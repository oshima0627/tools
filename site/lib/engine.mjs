/**
 * 公式料金データから月額・年額を計算する。
 * キャンペーン価格は使わない。税込の公式値は税抜へ換算しない。
 */

export const TAX_LABELS = {
  excluded: '税抜',
  included: '税込',
  not_stated: '税区分記載なし（公式ページ準拠）',
  unknown: '税区分記載なし（公式ページ準拠）',
};

export const CATEGORY_SLUGS = {
  accounting: 'accounting',
  invoice_expense: 'invoice-expense',
  attendance: 'attendance',
  chat_groupware: 'chat-groupware',
};

export const SLUG_TO_CATEGORY = Object.fromEntries(
  Object.entries(CATEGORY_SLUGS).map(([id, slug]) => [slug, id]),
);

export const HEADCOUNT_NOTES = {
  accounting: '会計の人数は、公式料金ページ上の利用者数として扱います。',
  invoice_expense: '請求書・経費精算の人数は、公式料金ページ上の利用者またはID数として扱います。',
  attendance: '勤怠管理の人数は、公式料金ページ上の従業員数として扱います。',
  chat_groupware: 'チャット／グループウェアの人数は、公式料金ページ上のユーザー数として扱います。',
};

const MF_SHARED_SERVICE = 'mf-cloud-corp';

export function taxLabel(tax) {
  return TAX_LABELS[tax] || TAX_LABELS.unknown;
}

export function formatYen(n) {
  if (n == null || Number.isNaN(n)) return '—';
  return `${Math.round(n).toLocaleString('ja-JP')}円`;
}

export function isMfSharedPlan(plan) {
  return plan.serviceId === MF_SHARED_SERVICE && Array.isArray(plan.alsoCategories);
}

export function planCategories(plan) {
  return [plan.category, ...(plan.alsoCategories || [])];
}

export function daysBetween(fromIso, toIso) {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

export function isStale(checkedAt, asOf, maxDays = 90) {
  if (!checkedAt || !asOf) return false;
  return daysBetween(checkedAt, asOf) > maxDays;
}

function cyclePrice(obj, cycle) {
  if (!obj) return null;
  if (cycle === 'annual') {
    if (obj.annualMonthlyEq != null) return obj.annualMonthlyEq;
    if (obj.annualTotal != null) return obj.annualTotal / 12;
    if (obj.monthly != null) return obj.monthly;
    return null;
  }
  if (obj.monthly != null) return obj.monthly;
  if (obj.annualMonthlyEq != null) return obj.annualMonthlyEq;
  if (obj.annualTotal != null) return obj.annualTotal / 12;
  return null;
}

function annualTotalOf(plan, monthlyEq, cycle) {
  if (cycle === 'annual' && plan.base && plan.base.annualTotal != null && !plan.extraUser && !plan.perUser) {
    return plan.base.annualTotal;
  }
  if (monthlyEq == null) return null;
  return monthlyEq * 12;
}

function billingList(plan) {
  if (Array.isArray(plan.billing) && plan.billing.length) return plan.billing;
  if (plan.base && plan.base.monthly === 0) return ['annual', 'monthly'];
  if (plan.model === 'quote') return [];
  return plan.billing || [];
}

function extraUnit(plan, cycle, headcount) {
  const extra = plan.extraUser;
  if (!extra) return { unit: 0, note: null, unknown: false };
  if (cycle === 'annual' && extra.annualMonthlyEqTiers) {
    const tiers = extra.annualMonthlyEqTiers;
    let unit = tiers['10ID'] ?? extra.monthly;
    if (headcount >= 100 && tiers['100ID'] != null) unit = tiers['100ID'];
    else if (headcount >= 50 && tiers['50ID'] != null) unit = tiers['50ID'];
    return { unit, note: extra.note || null, unknown: unit == null };
  }
  if (cycle === 'annual' && extra.annualMonthlyEq != null) {
    return { unit: extra.annualMonthlyEq, note: extra.note || null, unknown: false };
  }
  if (extra.monthly != null) {
    const note =
      cycle === 'annual' && extra.annualMonthlyEq == null
        ? extra.note || '追加単価は公式に月額として記載されている値を使っています。'
        : extra.note || null;
    return { unit: extra.monthly, note, unknown: false };
  }
  if (cycle === 'monthly' && extra.annualMonthlyEq != null && extra.monthly == null) {
    return {
      unit: null,
      note: extra.note || '月払い時の追加単価は公式比較表に記載なし',
      unknown: true,
    };
  }
  return { unit: extra.monthly ?? extra.annualMonthlyEq ?? null, note: extra.note || null, unknown: extra.monthly == null && extra.annualMonthlyEq == null };
}

function mfExtraForCategories(plan, categories, headcount) {
  const table = plan.perServiceExtra;
  if (!table) return { extra: 0, notes: [] };
  const notes = [];
  let extra = 0;
  const wanted = new Set();
  for (const cat of categories) {
    if (cat === 'accounting') wanted.add('accounting');
    if (cat === 'invoice_expense') {
      wanted.add('invoice');
      wanted.add('expense');
    }
    if (cat === 'attendance') wanted.add('attendance');
  }
  for (const key of wanted) {
    const row = table[key];
    if (!row) continue;
    const over = Math.max(0, headcount - row.included);
    if (over > 0) {
      extra += over * row.unit;
      const label =
        key === 'accounting' ? '会計' : key === 'invoice' ? '請求書' : key === 'expense' ? '経費' : '勤怠';
      notes.push(`${label}の追加: ${row.included}名まで含み、超過${over}名 × ${row.unit}円`);
      if (row.activeUsersOnly) {
        notes.push('経費の追加単価は、公式記載どおり申請・承認を行ったユーザーが対象です。試算では入力人数を使っています。');
      }
    }
  }
  return { extra, notes };
}

function jobcanFeatureCount(features) {
  const keys = ['出勤管理', 'シフト管理', '休暇・申請管理', '休暇申請管理', '工数管理'];
  const selected = (features || []).filter((f) => keys.some((k) => f.includes(k) || k.includes(f)));
  const uniq = new Set(
    selected.map((f) => {
      if (f.includes('シフト')) return 'シフト管理';
      if (f.includes('休暇')) return '休暇・申請管理';
      if (f.includes('工数')) return '工数管理';
      return '出勤管理';
    }),
  );
  if (uniq.has('工数管理') && uniq.size === 1) {
    return { count: 1, note: '工数管理は単独利用不可のため、出勤管理を含む1機能として試算しています。' };
  }
  return { count: Math.max(1, uniq.size || 1), note: uniq.size ? null : '機能未選択のため、1機能（200円/人）で試算しています。' };
}

function matchesAudience(plan, audience) {
  if (!audience) return true;
  if (!Array.isArray(plan.audience) || !plan.audience.length) return true;
  return plan.audience.includes(audience);
}

function matchesFeatures(plan, required) {
  if (!required || !required.length) return true;
  const hay = [...(plan.features || []), ...(plan.limits || [])].join(' ');
  return required.every((feat) => hay.includes(feat) || (plan.features || []).some((f) => f.includes(feat)));
}

function unavailable(plan, reason) {
  return {
    planId: plan.id,
    serviceId: plan.serviceId,
    name: plan.name,
    plan: plan.plan,
    model: plan.model,
    tax: plan.tax,
    taxLabel: taxLabel(plan.tax),
    status: 'unavailable',
    monthly: null,
    annual: null,
    displayMonthly: reason,
    displayAnnual: reason,
    notes: [reason],
    quote: plan.model === 'quote',
  };
}

export function calculatePlan(plan, input = {}) {
  const headcount = Math.max(1, Number(input.headcount) || 1);
  const cycle = input.cycle === 'monthly' ? 'monthly' : 'annual';
  const categories = input.categories && input.categories.length ? input.categories : planCategories(plan);
  const notes = [];
  const billing = billingList(plan);

  if (plan.model === 'quote') {
    let display = plan.quoteLabel || '要見積もり（公式非公開）';
    if (plan.publishedFloor && plan.publishedFloor.monthlyFrom != null) {
      display = `要見積もり（公式下限: ${formatYen(plan.publishedFloor.monthlyFrom)}〜）`;
      notes.push(plan.publishedFloor.note);
    }
    notes.push('公式が金額を公開していないため、推測の月額は出していません。');
    return {
      planId: plan.id,
      serviceId: plan.serviceId,
      name: plan.name,
      plan: plan.plan,
      model: plan.model,
      tax: plan.tax,
      taxLabel: taxLabel(plan.tax),
      status: 'quote',
      monthly: null,
      annual: null,
      displayMonthly: display,
      displayAnnual: display,
      floorMonthly: plan.publishedFloor ? plan.publishedFloor.monthlyFrom : null,
      notes: [...notes, ...(plan.notes || [])],
      quote: true,
    };
  }

  if (plan.maxUsers != null && headcount > plan.maxUsers) {
    return unavailable(plan, `このプランの公式上限は${plan.maxUsers}人です`);
  }
  if (plan.extraUser && plan.extraUser.maxUsers != null && headcount > plan.extraUser.maxUsers) {
    return unavailable(plan, `このプランの公式上限は${plan.extraUser.maxUsers}人です`);
  }

  const limitText = (plan.limits || []).join(' ');
  const userLimit = limitText.match(/ユーザー(?:数)?\s*(\d+)人まで/) || limitText.match(/最大(\d+)ユーザー/);
  if (userLimit && headcount > Number(userLimit[1])) {
    return unavailable(plan, `公式の利用上限は${userLimit[1]}人です`);
  }

  if (billing.length && !billing.includes(cycle)) {
    if (cycle === 'monthly' && billing.includes('annual')) {
      notes.push('年払いのみ');
    } else if (cycle === 'annual' && billing.includes('monthly') && !billing.includes('annual')) {
      notes.push('公式ページに年払いの記載がないため、月額×12で年額を示します。');
    }
  }

  let monthly = null;

  if (plan.id === 'smaregi-standard') {
    const included = plan.includedUsers ?? 10;
    const unit = plan.extraUser?.monthly ?? 110;
    monthly = headcount <= included ? 0 : headcount * unit;
    notes.push(plan.base?.note || '従業員10名まで無料。11名以上は公式の税込単価で計算します。');
  } else if (plan.model === 'flat') {
    monthly = cyclePrice(plan.base, billing.includes(cycle) || !billing.length ? cycle : billing[0]);
    if (plan.base && plan.base.annualTotal != null && plan.base.annualMonthlyEq == null && cycle === 'annual') {
      notes.push('年額一括の公式値を優先し、月あたりは年額÷12です。');
    }
  } else if (plan.model === 'per_user') {
    const billed = Math.max(headcount, plan.minUsers || 1);
    if (plan.minUsers && headcount < plan.minUsers) {
      notes.push(`最小ユーザー数は${plan.minUsers}のため、${plan.minUsers}人分で計算しています。`);
    }
    const unit = cyclePrice(plan.perUser, billing.includes(cycle) || !billing.length ? cycle : billing[0]);
    monthly = unit == null ? null : unit * billed;
  } else if (plan.model === 'base_plus_extra_users') {
    const useCycle = billing.includes(cycle) || !billing.length ? cycle : billing[0];
    const base = cyclePrice(plan.base, useCycle);
    if (isMfSharedPlan(plan) && plan.perServiceExtra) {
      const mf = mfExtraForCategories(plan, categories, headcount);
      monthly = base == null ? null : base + mf.extra;
      notes.push(...mf.notes);
    } else {
      const included = plan.includedUsers ?? 0;
      const over = Math.max(0, headcount - included);
      const extra = extraUnit(plan, useCycle, headcount);
      if (extra.note) notes.push(extra.note);
      if (over > 0 && extra.unknown) {
        return {
          planId: plan.id,
          serviceId: plan.serviceId,
          name: plan.name,
          plan: plan.plan,
          model: plan.model,
          tax: plan.tax,
          taxLabel: taxLabel(plan.tax),
          status: 'partial',
          monthly: base,
          annual: base == null ? null : base * 12,
          displayMonthly: `${formatYen(base)} ＋ 追加単価は公式比較表に記載なし`,
          displayAnnual: `${formatYen(base == null ? null : base * 12)} ＋ 追加単価は公式比較表に記載なし`,
          notes: [...notes, '超過人数の追加単価が公式に無いため、推測していません。', ...(plan.notes || [])],
          quote: false,
        };
      }
      monthly = base == null ? null : base + over * (extra.unit || 0);
    }
  } else if (plan.model === 'per_user_with_minimum') {
    const feat = jobcanFeatureCount(input.jobcanFeatures || input.features);
    if (feat.note) notes.push(feat.note);
    const table = plan.perUser && plan.perUser.byFeatureCount;
    const unit = table ? table[String(feat.count)] : cyclePrice(plan.perUser, 'monthly');
    const raw = unit == null ? null : unit * headcount;
    const min = plan.minimumMonthly ?? 0;
    monthly = raw == null ? null : Math.max(min, raw);
    notes.push(`機能数${feat.count}、単価${unit}円/人、最低利用料金${formatYen(min)}（税抜）。`);
  }

  if (monthly == null) {
    return unavailable(plan, '公式料金から月額を確定できません');
  }

  if (plan.tax === 'included') notes.push('税込表示（公式値のまま。税抜へは換算していません）');
  if (plan.tax === 'not_stated' || plan.tax === 'unknown') notes.push(taxLabel(plan.tax));
  if (plan.campaign) notes.push(`公式にキャンペーン記載あり（試算には使っていません）: ${plan.campaign}`);
  if (isMfSharedPlan(plan)) {
    notes.push('マネーフォワード クラウドの共通プランです。会計・請求書・経費・勤怠などを併用しても基本料金は1回のみです。');
  }
  if (plan.usageFees && plan.usageFees.length) {
    notes.push('従量課金は試算に含めていません。公式記載: ' + plan.usageFees.join(' / '));
  }

  const annual = annualTotalOf(plan, monthly, billing.includes(cycle) || !billing.length ? cycle : billing[0]);
  const tax = taxLabel(plan.tax);

  return {
    planId: plan.id,
    serviceId: plan.serviceId,
    name: plan.name,
    plan: plan.plan,
    model: plan.model,
    tax: plan.tax,
    taxLabel: tax,
    status: 'priced',
    monthly,
    annual,
    displayMonthly: `${formatYen(monthly)}（${tax}）`,
    displayAnnual: `${formatYen(annual)}（${tax}）`,
    notes: [...notes, ...(plan.notes || [])],
    quote: false,
    mfShared: isMfSharedPlan(plan),
  };
}

export function filterPlans(plans, input = {}) {
  const categories = input.categories && input.categories.length ? input.categories : null;
  return plans.filter((plan) => {
    if (categories) {
      const cats = planCategories(plan);
      if (!cats.some((c) => categories.includes(c))) return false;
    }
    if (!matchesAudience(plan, input.audience)) return false;
    if (!matchesFeatures(plan, input.features)) return false;
    return true;
  });
}

export function simulate(data, input = {}) {
  const categories = input.categories && input.categories.length ? input.categories : data.categories.map((c) => c.id);
  const plans = filterPlans(data.plans, { ...input, categories });
  const byCategory = {};
  for (const cat of categories) {
    byCategory[cat] = plans
      .filter((p) => planCategories(p).includes(cat))
      .map((plan) => calculatePlan(plan, { ...input, categories: [cat] }));
  }

  const picks = [];
  for (const cat of categories) {
    const priced = (byCategory[cat] || []).filter((r) => r.status === 'priced');
    priced.sort((a, b) => a.monthly - b.monthly || a.planId.localeCompare(b.planId));
    if (priced[0]) picks.push({ category: cat, result: priced[0] });
  }

  const combined = combineResults(
    picks.map((p) => data.plans.find((pl) => pl.id === p.result.planId)),
    { ...input, categories },
    data,
  );

  return { categories, byCategory, picks, combined };
}

export function combineResults(selectedPlans, input, data) {
  const notes = [];
  const seenMf = new Set();
  let monthly = 0;
  let complete = true;
  const lines = [];
  const cats = input.categories || [];

  const mfPlans = selectedPlans.filter((p) => p && isMfSharedPlan(p));
  const uniqueMfIds = [...new Set(mfPlans.map((p) => p.id))];

  for (const plan of selectedPlans) {
    if (!plan) continue;
    if (isMfSharedPlan(plan)) {
      if (seenMf.has(plan.id)) continue;
      seenMf.add(plan.id);
      const result = calculatePlan(plan, { ...input, categories: cats });
      lines.push(result);
      if (result.status !== 'priced') complete = false;
      else monthly += result.monthly;
      if (mfPlans.filter((p) => p.id === plan.id).length > 1 || cats.filter((c) => planCategories(plan).includes(c)).length > 1) {
        notes.push('マネーフォワード クラウドの共通プラン基本料金は、複数分野でも1回だけ計上しています。');
      }
      continue;
    }
    const result = calculatePlan(plan, input);
    lines.push(result);
    if (result.status !== 'priced') complete = false;
    else monthly += result.monthly;
  }

  if (uniqueMfIds.length > 1) {
    notes.push('異なるマネーフォワード共通プランが同時に選ばれています。契約は1プランである前提で、基本料金の重複だけを除いています。');
  }

  return {
    monthly: complete ? monthly : null,
    annual: complete ? monthly * 12 : null,
    complete,
    lines,
    notes: [...new Set(notes)],
    mfDeduped: seenMf.size > 0 && mfPlans.length > seenMf.size,
  };
}

export function affiliateSlotUrl(slot) {
  if (slot == null || slot === '') return null;
  if (typeof slot === 'string') {
    const href = slot.trim();
    return href || null;
  }
  if (typeof slot === 'object' && typeof slot.url === 'string') {
    const href = slot.url.trim();
    return href || null;
  }
  return null;
}

export function affiliateSlotImpressionUrl(slot) {
  if (!slot || typeof slot !== 'object' || Array.isArray(slot)) return null;
  if (typeof slot.impressionUrl !== 'string') return null;
  const href = slot.impressionUrl.trim();
  return href || null;
}

export function officialHref(plan, affiliateLinks) {
  const slot = affiliateLinks && affiliateLinks.links ? affiliateLinks.links[plan.serviceId] : null;
  const href = affiliateSlotUrl(slot);
  if (href) {
    return { href, sponsored: true, impressionUrl: affiliateSlotImpressionUrl(slot) };
  }
  return { href: plan.pricingUrl, sponsored: false, impressionUrl: null };
}
