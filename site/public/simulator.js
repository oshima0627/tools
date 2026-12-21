(function () {
  const root = document.getElementById('simulator');
  if (!root || !window.ToolsEngine) return;

  const Engine = window.ToolsEngine;
  const dataUrl = root.getAttribute('data-pricing') || '/pricing-data.json';
  const affiliateUrl = root.getAttribute('data-affiliate') || '/affiliate-links.json';
  const lockedCategory = root.getAttribute('data-category') || '';

  const els = {
    headcount: root.querySelector('[name="headcount"]'),
    range: root.querySelector('#headcount-range'),
    cats: [...root.querySelectorAll('[name="category"]')],
    feats: [...root.querySelectorAll('[name="feature"]')],
    jobcan: [...root.querySelectorAll('[name="jobcan"]')],
    jobcanPanel: root.querySelector('[data-jobcan-panel]'),
    out: root.querySelector('[data-sim-out]'),
    totalEmpty: root.querySelector('[data-total-empty]'),
    totalMonthly: root.querySelector('[data-total-monthly]'),
    totalAnnual: root.querySelector('[data-total-annual]'),
    breakdown: root.querySelector('[data-breakdown]'),
    copyBtn: root.querySelector('[data-copy-estimate]'),
    stickyAmount: document.querySelector('[data-sticky-amount]'),
    stickyJump: document.querySelector('[data-sticky-jump]'),
    quick: [...root.querySelectorAll('[data-headcount]')],
  };

  const picks = {};
  let lastCopyText = '';
  let cache = { data: null, affiliate: null };
  let lastCandidateKey = '';
  let pointerDown = false;
  let queuedRun = false;

  function selected(list) {
    return list.filter((el) => el.checked).map((el) => el.value);
  }

  function checkedValue(name, fallback) {
    const el = root.querySelector('[name="' + name + '"]:checked');
    return el ? el.value : fallback;
  }

  function esc(s) {
    return String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  function clampHeadcount(value) {
    return Math.max(1, Math.round(Number(value) || 1));
  }

  function syncHeadcount(value, source) {
    const n = clampHeadcount(value);
    if (els.headcount && source !== 'number') els.headcount.value = String(n);
    if (els.range) {
      const capped = Math.min(50, n);
      els.range.value = String(capped);
      const min = Number(els.range.min) || 1;
      const max = Number(els.range.max) || 50;
      const pct = ((capped - min) / (max - min)) * 100;
      els.range.style.setProperty('--pct', pct + '%');
    }
    els.quick.forEach((btn) => {
      btn.setAttribute('aria-pressed', Number(btn.getAttribute('data-headcount')) === n ? 'true' : 'false');
    });
    return n;
  }

  function bindAccordion() {
    const details = root.querySelector('details.sim-more');
    if (!details) return;
    const summary = details.querySelector('summary');
    const panel = details.querySelector('.acc-panel');
    const inner = panel && panel.querySelector('.acc-inner');
    if (!summary || !panel || !inner) return;
    summary.setAttribute('aria-expanded', details.open ? 'true' : 'false');
    summary.addEventListener('click', (event) => {
      event.preventDefault();
      if (details.open) {
        panel.style.height = inner.offsetHeight + 'px';
        panel.getBoundingClientRect();
        panel.style.height = '0px';
        const done = (e) => {
          if (e.propertyName !== 'height') return;
          details.open = false;
          panel.style.height = '';
          panel.removeEventListener('transitionend', done);
          summary.setAttribute('aria-expanded', 'false');
        };
        panel.addEventListener('transitionend', done);
        return;
      }
      details.open = true;
      panel.style.height = '0px';
      panel.getBoundingClientRect();
      panel.style.height = inner.offsetHeight + 'px';
      const done = (e) => {
        if (e.propertyName !== 'height') return;
        panel.style.height = 'auto';
        panel.removeEventListener('transitionend', done);
      };
      panel.addEventListener('transitionend', done);
      summary.setAttribute('aria-expanded', 'true');
    });
  }

  function attendanceOn(categories) {
    return categories.includes('attendance');
  }

  function syncJobcanPanel(categories) {
    if (!els.jobcanPanel) return;
    els.jobcanPanel.hidden = !attendanceOn(categories);
  }

  function readInput() {
    const categories = lockedCategory ? [lockedCategory] : selected(els.cats);
    const headcount = syncHeadcount(els.headcount && els.headcount.value, 'read');
    const next = {
      audience: checkedValue('audience', 'corporate'),
      headcount,
      cycle: checkedValue('cycle', 'annual'),
      categories: categories.length ? categories : ['accounting'],
      features: selected(els.feats),
      jobcanFeatures: selected(els.jobcan),
    };
    syncJobcanPanel(next.categories);
    return next;
  }

  function byPlan(data, id) {
    return data.plans.find((p) => p.id === id);
  }

  function impressionPixel(impressionUrl) {
    if (!impressionUrl) return '';
    return (
      '<img src="' +
      esc(impressionUrl) +
      '" width="1" height="1" style="border:none;" loading="lazy" alt="">'
    );
  }

  function sourceLinks(plan, affiliate) {
    const link = Engine.officialHref(plan, affiliate);
    if (link.sponsored) {
      return (
        '<div class="source-links"><p><a class="btn btn-cta" href="' +
        esc(link.href) +
        '" rel="sponsored noopener noreferrer" referrerpolicy="no-referrer-when-downgrade">公式サイトを見る（PR・広告）</a>' +
        impressionPixel(link.impressionUrl) +
        '</p>' +
        '<p class="note">出典: 公式料金ページ（確認日: ' +
        esc(plan.checkedAt) +
        '） <a href="' +
        esc(plan.pricingUrl) +
        '" rel="noopener noreferrer">' +
        esc(plan.pricingUrl) +
        '</a></p></div>'
      );
    }
    return (
      '<div class="source-links"><p><a class="btn btn-ghost" href="' +
      esc(plan.pricingUrl) +
      '" rel="noopener noreferrer">公式料金ページ（確認日: ' +
      esc(plan.checkedAt) +
      '）</a></p></div>'
    );
  }

  function yenHero(n) {
    if (n == null || Number.isNaN(n)) return '—';
    return '¥' + Math.round(n).toLocaleString('ja-JP');
  }

  function audienceLabel(value) {
    return value === 'sole_proprietor' ? '個人事業主' : '法人';
  }

  function cycleLabel(value) {
    return value === 'monthly' ? '月払い' : '年払い';
  }

  function prunePicks(sim) {
    for (const cat of Object.keys(picks)) {
      const rows = sim.byCategory[cat] || [];
      if (!rows.some((row) => row.planId === picks[cat] && row.status === 'priced')) {
        delete picks[cat];
      }
    }
    for (const cat of Object.keys(picks)) {
      if (!sim.categories.includes(cat)) delete picks[cat];
    }
  }

  function selectedPlans(data, sim) {
    return sim.categories.map((cat) => (picks[cat] ? byPlan(data, picks[cat]) : null)).filter(Boolean);
  }

  function updateSticky(combined, hasPicks) {
    if (!els.stickyAmount) return;
    if (!hasPicks) {
      els.stickyAmount.textContent = 'プラン未選択';
      return;
    }
    if (!combined || !combined.complete || combined.monthly == null) {
      els.stickyAmount.textContent = '合計を確定できません';
      return;
    }
    const taxMark = combined.hasUnstatedTax ? '' : '（税込）';
    els.stickyAmount.textContent = yenHero(combined.monthly) + taxMark + ' /月';
  }

  function updateTotals(input, combined, chosen) {
    if (!chosen.length) {
      els.totalEmpty.hidden = false;
      els.totalEmpty.textContent = '各分野からプランを選ぶと、月額合計を表示します。最安値の自動合計は出していません。';
      els.totalMonthly.hidden = true;
      els.totalAnnual.hidden = true;
    } else if (combined.complete && combined.monthly != null) {
      els.totalEmpty.hidden = true;
      els.totalMonthly.hidden = false;
      els.totalAnnual.hidden = false;
      const taxMark = combined.hasUnstatedTax ? '' : '（税込）';
      els.totalMonthly.innerHTML = esc(yenHero(combined.monthly)) + '<span>/月' + taxMark + '</span>';
      els.totalAnnual.textContent =
        '年額 ' + Engine.formatYen(combined.annual) + taxMark + '（' + cycleLabel(input.cycle) + 'の場合）';
    } else {
      els.totalEmpty.hidden = false;
      els.totalEmpty.textContent = '選んだプランに要見積もり等が含まれるため、合計金額は出していません。';
      els.totalMonthly.hidden = true;
      els.totalAnnual.hidden = true;
    }

    if (!combined.lines.length) {
      els.breakdown.hidden = true;
      els.breakdown.innerHTML = '';
    } else {
      els.breakdown.hidden = false;
      els.breakdown.innerHTML = combined.lines
        .map((line) => {
          return (
            '<li><div>' +
            esc(line.name) +
            '<span class="muted">' +
            esc(line.plan) +
            ' ／ ' +
            esc(line.taxLabel) +
            '</span></div><div class="price">' +
            esc(line.displayMonthly) +
            '</div></li>'
          );
        })
        .join('');
    }
  }

  function buildCopyText(data, input, sim, combined, catName) {
    const lines = [];
    lines.push('業務ツール見積もり帳');
    lines.push('事業形態: ' + audienceLabel(input.audience));
    lines.push('利用人数: ' + input.headcount + '人');
    lines.push('支払サイクル: ' + cycleLabel(input.cycle));
    lines.push('分野: ' + input.categories.map((id) => catName[id] || id).join('、'));
    if (input.features.length) lines.push('必須機能: ' + input.features.join('、'));
    if (input.categories.includes('attendance') && input.jobcanFeatures.length) {
      lines.push('ジョブカン機能: ' + input.jobcanFeatures.join('、'));
    }
    lines.push('');
    const chosen = selectedPlans(data, sim);
    if (!chosen.length) {
      lines.push('合計対象のプランは未選択です。');
    } else {
      for (const line of combined.lines) {
        lines.push(line.name + ' ／ ' + line.plan);
        lines.push('  月額 ' + line.displayMonthly + ' ／ 年額 ' + line.displayAnnual);
        lines.push('  税区分: ' + line.taxLabel);
      }
      lines.push('');
      if (combined.complete && combined.monthly != null) {
        lines.push('月額合計: ' + (combined.displayMonthly || Engine.formatYen(combined.monthly)));
        lines.push('年額: ' + (combined.displayAnnual || Engine.formatYen(combined.annual)));
      } else {
        lines.push('月額合計: 要見積もり等を含むため確定していません');
      }
      if (combined.notes && combined.notes.length) {
        lines.push(combined.notes.join(' '));
      }
    }
    lines.push('');
    lines.push('試算は概算です。オプション・キャンペーン・契約条件により実際の請求額は異なります。');
    lines.push('https://tools.nexeed-lab.com/');
    return lines.join('\n');
  }

  function candidateKey(input) {
    return JSON.stringify(input);
  }

  function renderCandidates(data, affiliate, input, sim, catName) {
    let html = '';
    html += '<p class="note">' + (Engine.HEADCOUNT_NOTES[input.categories[0]] || '') + '</p>';
    if (input.categories.length > 1) {
      html += '<p class="note">人数の意味は分野ごとに異なります。会計は利用者、勤怠は従業員、チャットはユーザーとして公式条件に当てています。</p>';
    }

    for (const cat of sim.categories) {
      const rows = sim.byCategory[cat] || [];
      html += '<h3>' + (catName[cat] || cat) + '</h3>';
      html += '<div class="sim-cards">';
      for (const row of rows) {
        const plan = data.plans.find((p) => p.id === row.planId);
        const picked = picks[cat] === row.planId;
        html += '<article class="sim-card' + (picked ? ' is-picked' : '') + '" data-plan-id="' + esc(row.planId) + '" data-cat="' + esc(cat) + '">';
        html += '<div class="sim-card__main">';
        html += '<h4>' + esc(row.name) + ' ／ ' + esc(row.plan) + '</h4>';
        if (row.status === 'priced') {
          html +=
            '<p class="price' +
            (row.tax === 'included' ? ' tax-included' : '') +
            '">月額 ' +
            esc(row.displayMonthly) +
            ' ／ 年額 ' +
            esc(row.displayAnnual) +
            '</p>';
          html +=
            '<label class="pick-plan"><input type="radio" name="pick-' +
            esc(cat) +
            '" value="' +
            esc(row.planId) +
            '"' +
            (picked ? ' checked' : '') +
            '> このプランを合計に入れる</label>';
        } else {
          html += '<p class="price">' + esc(row.displayMonthly) + '</p>';
        }
        html += '<p class="note">税区分: ' + esc(row.taxLabel) + '</p>';
        html += '</div>';
        html += sourceLinks(plan, affiliate);
        if (row.notes && row.notes.length) {
          const notes = row.notes.filter((n) => n !== row.displayMonthly).slice(0, 3);
          if (notes.length) html += '<p class="note">' + esc(notes.join(' / ')) + '</p>';
        }
        html += '</article>';
      }
      html += '</div>';
    }

    html += '<h3>選び方と合計の注意</h3>';
    html +=
      '<p>上の一覧は分野ごとの候補です。無料プランがある分野では 0円の候補が含まれます。契約するプランを選び、その金額を足して判断してください。掲載順位は料金の計算結果であり、報酬の有無では変えていません。</p>';
    if (input.categories.length > 1) {
      const mf = data.plans.find((p) => p.id === 'mf-corp-small');
      if (mf && input.audience === 'corporate' && input.headcount <= 3) {
        const one = Engine.calculatePlan(mf, { headcount: input.headcount, cycle: input.cycle, categories: input.categories });
        html +=
          '<p class="note">マネーフォワード クラウドのスモールビジネスプランを会計・請求書・勤怠で併用する場合、基本料金は1回だけです。いまの人数・サイクルでは月額 ' +
          esc(one.displayMonthly) +
          '、年額 ' +
          esc(one.displayAnnual) +
          ' です。分野ごとに足すと基本料金が重複します。</p>';
      } else if (mf && input.audience === 'corporate') {
        const one = Engine.calculatePlan(byPlan(data, input.headcount <= 1 ? 'mf-corp-hitori' : 'mf-corp-business'), {
          headcount: input.headcount,
          cycle: input.cycle,
          categories: input.categories,
        });
        html +=
          '<p class="note">マネーフォワード クラウドの共通プランは、複数分野で併用しても基本料金は1回だけです。試算例: ' +
          esc(one.name) +
          ' ' +
          esc(one.plan) +
          ' は月額 ' +
          esc(one.displayMonthly) +
          '、年額 ' +
          esc(one.displayAnnual) +
          '。</p>';
      }
    }
    html +=
      '<p class="note">試算は概算です。オプション・キャンペーン・契約条件により実際の請求額は異なります。掲載順位は料金の計算結果であり、報酬の有無では変えていません。</p>';
    els.out.innerHTML = html;
  }

  function syncPickStyles() {
    els.out.querySelectorAll('.sim-card').forEach((card) => {
      const cat = card.getAttribute('data-cat');
      const planId = card.getAttribute('data-plan-id');
      const picked = picks[cat] === planId;
      card.classList.toggle('is-picked', picked);
      const radio = card.querySelector('input[type="radio"]');
      if (radio) radio.checked = picked;
    });
  }

  function render(data, affiliate, input, rebuildCandidates) {
    const sim = Engine.simulate(data, input);
    prunePicks(sim);
    const catName = Object.fromEntries((data.categories || []).map((c) => [c.id, c.name]));
    const chosen = selectedPlans(data, sim);
    const combined = chosen.length
      ? Engine.combineResults(chosen, { ...input, categories: input.categories }, data)
      : { complete: false, monthly: null, annual: null, lines: [], notes: [] };

    updateTotals(input, combined, chosen);
    if (rebuildCandidates) renderCandidates(data, affiliate, input, sim, catName);
    else syncPickStyles();

    let extra = '';
    if (combined.notes && combined.notes.length) extra += '<p class="note">' + esc(combined.notes.join(' ')) + '</p>';
    let noteBox = root.querySelector('[data-total-notes]');
    if (!noteBox) {
      noteBox = document.createElement('div');
      noteBox.setAttribute('data-total-notes', '');
      els.breakdown.after(noteBox);
    }
    noteBox.innerHTML = extra;

    lastCopyText = buildCopyText(data, input, sim, combined, catName);
    updateSticky(combined, chosen.length > 0);
    document.body.classList.add('has-sticky-total');
  }

  function runNow() {
    if (!cache.data) return;
    const input = readInput();
    const key = candidateKey(input);
    const rebuild = key !== lastCandidateKey;
    lastCandidateKey = key;
    render(cache.data, cache.affiliate, input, rebuild);
  }

  function run() {
    if (pointerDown) {
      queuedRun = true;
      return;
    }
    runNow();
  }

  async function copyEstimate() {
    const btn = els.copyBtn;
    const text = lastCopyText;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      if (btn) {
        btn.dataset.copied = 'true';
        btn.textContent = 'コピーしました';
        setTimeout(() => {
          btn.dataset.copied = 'false';
          btn.textContent = '見積もり内訳をコピー';
        }, 1800);
      }
    } catch {
      if (btn) btn.textContent = 'コピーできませんでした';
    }
  }

  function applyPick(target) {
    if (!target || !target.name || target.name.indexOf('pick-') !== 0) return false;
    picks[target.name.slice(5)] = target.value;
    lastCandidateKey = candidateKey(readInput());
    if (cache.data) render(cache.data, cache.affiliate, readInput(), false);
    return true;
  }

  document.addEventListener('pointerdown', () => {
    pointerDown = true;
  });
  document.addEventListener('pointerup', () => {
    pointerDown = false;
    if (queuedRun) {
      queuedRun = false;
      runNow();
    }
  });
  document.addEventListener('pointercancel', () => {
    pointerDown = false;
    if (queuedRun) {
      queuedRun = false;
      runNow();
    }
  });

  root.addEventListener('input', (ev) => {
    if (ev.target && ev.target.closest && ev.target.closest('[data-sim-out]')) return;
    if (ev.target && ev.target.id === 'headcount-range') syncHeadcount(ev.target.value, 'range');
    if (ev.target && ev.target.name === 'headcount') syncHeadcount(ev.target.value, 'number');
    run();
  });
  root.addEventListener('change', (ev) => {
    if (applyPick(ev.target)) return;
    if (ev.target && ev.target.closest && ev.target.closest('[data-sim-out]')) return;
    run();
  });
  root.addEventListener('click', (ev) => {
    const quick = ev.target.closest('[data-headcount]');
    if (quick && root.contains(quick)) {
      syncHeadcount(quick.getAttribute('data-headcount'), 'quick');
      run();
      return;
    }
    const pick = ev.target.closest('input[name^="pick-"]');
    if (pick) applyPick(pick);
  });

  bindAccordion();
  if (els.copyBtn) els.copyBtn.addEventListener('click', copyEstimate);

  if (els.stickyJump) {
    els.stickyJump.addEventListener('click', () => {
      const target = document.getElementById('sim-total') || document.getElementById('sim-result');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  Promise.all([
    fetch(dataUrl).then((r) => r.json()),
    fetch(affiliateUrl)
      .then((r) => r.json())
      .catch(() => ({ links: {} })),
  ])
    .then(([data, affiliate]) => {
      cache = { data, affiliate };
      runNow();
    })
    .catch(() => {
      els.out.innerHTML = '<p class="warn">料金データを読み込めませんでした。</p>';
    });
})();
