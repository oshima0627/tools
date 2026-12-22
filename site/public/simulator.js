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
    resultMeta: root.querySelector('[data-result-meta]'),
    copyBtn: root.querySelector('[data-copy-estimate]'),
    quick: [...root.querySelectorAll('[data-headcount]')],
  };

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

  function isA8Link(link) {
    if (!link) return false;
    const asp = String(link.asp || '')
      .trim()
      .toLowerCase();
    if (asp === 'a8' || asp === 'a8.net') return true;
    if (typeof link.href === 'string' && /^https:\/\/px\.a8\.net\/svt\/ejp\?a8mat=/.test(link.href)) return true;
    if (typeof link.impressionUrl === 'string' && /^https:\/\/www\d+\.a8\.net\/0\.gif\?a8mat=/.test(link.impressionUrl)) {
      return true;
    }
    return false;
  }

  function isFreeeWizOffer(plan, link) {
    return Boolean(
      plan &&
        (plan.serviceId === 'freee-accounting-corp' || plan.serviceId === 'freee-accounting-ind') &&
        isA8Link(link),
    );
  }

  function impressionPixel(link) {
    if (!link || !link.impressionUrl) return '';
    if (isA8Link(link)) {
      return '<img src="' + esc(link.impressionUrl) + '" width="1" height="1" border="0" alt="">';
    }
    return (
      '<img src="' +
      esc(link.impressionUrl) +
      '" width="1" height="1" style="border:none;" loading="lazy" alt="">'
    );
  }

  function offerBadges(plan) {
    if (!Engine.offerBadgesHtml) return '';
    return Engine.offerBadgesHtml(plan, esc);
  }

  function uniqueOfficialUrls(plans) {
    const seen = {};
    const urls = [];
    for (let i = 0; i < plans.length; i += 1) {
      const url = plans[i] && plans[i].pricingUrl;
      if (!url || seen[url]) continue;
      seen[url] = true;
      urls.push(plans[i]);
    }
    return urls;
  }

  function officialNotes(plans) {
    return uniqueOfficialUrls(plans)
      .map((plan) => {
        return (
          '<p class="note">出典: ' +
          esc(plan.name) +
          ' 公式料金ページ（確認日: ' +
          esc(plan.checkedAt) +
          '） <a href="' +
          esc(plan.pricingUrl) +
          '" rel="noopener noreferrer">' +
          esc(plan.pricingUrl) +
          '</a></p>'
        );
      })
      .join('');
  }

  function ctaLabelHtml(label) {
    const text = String(label || '');
    const suffixes = ['（PR・広告）', '（PR）'];
    for (let i = 0; i < suffixes.length; i += 1) {
      const suffix = suffixes[i];
      if (text.slice(-suffix.length) === suffix) {
        return (
          '<span class="cta-label">' +
          esc(text.slice(0, -suffix.length)) +
          '<span class="cta-pr">' +
          esc(suffix) +
          '</span></span>'
        );
      }
    }
    return '<span class="cta-label">' + esc(text) + '</span>';
  }

  function sourceLinks(plan, affiliate, plans) {
    const groupPlans = plans && plans.length ? plans : [plan];
    const link = Engine.officialHref(plan, affiliate);
    const name = plan && plan.name ? plan.name : '';
    if (link.sponsored) {
      const wiz = isFreeeWizOffer(plan, link);
      const rel = isA8Link(link)
        ? 'noopener noreferrer nofollow sponsored'
        : 'sponsored noopener noreferrer';
      const label = wiz
        ? name + 'の申込ページを見る（PR・広告）'
        : name + 'の公式サイトを見る（PR・広告）';
      const wizNote = wiz
        ? '<p class="note affiliate-note">この広告リンクは株式会社Wizの申込導線です。料金・契約条件は公式料金ページで確認してください。</p>'
        : '';
      return (
        '<div class="source-links"><p><a class="btn btn-cta" href="' +
        esc(link.href) +
        '" rel="' +
        rel +
        '" referrerpolicy="no-referrer-when-downgrade">' +
        ctaLabelHtml(label) +
        '</a>' +
        impressionPixel(link) +
        '</p>' +
        wizNote +
        officialNotes(groupPlans) +
        '</div>'
      );
    }
    const officialLabel = name ? name + 'の公式サイトを見る' : '公式サイトを見る';
    return (
      '<div class="source-links"><p><a class="btn btn-ghost" href="' +
      esc(plan.pricingUrl) +
      '" rel="noopener noreferrer">' +
      esc(officialLabel) +
      '</a></p>' +
      officialNotes(groupPlans) +
      '</div>'
    );
  }

  function groupRowsByService(rows, data) {
    const groups = [];
    const map = {};
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const plan = data.plans.find((p) => p.id === row.planId);
      if (!plan) continue;
      if (!map[plan.serviceId]) {
        map[plan.serviceId] = { serviceId: plan.serviceId, name: plan.name, plan: plan, items: [] };
        groups.push(map[plan.serviceId]);
      }
      map[plan.serviceId].items.push({ row: row, plan: plan });
    }
    return groups;
  }

  function audienceLabel(value) {
    return value === 'sole_proprietor' ? '個人事業主' : '法人';
  }

  function cycleLabel(value) {
    return value === 'monthly' ? '月払い' : '年払い';
  }

  function resultCount(sim) {
    return sim.categories.reduce((sum, cat) => sum + ((sim.byCategory[cat] || []).length), 0);
  }

  function categoryRows(sim, cat) {
    return [...(sim.byCategory[cat] || [])].sort((a, b) => {
      const ap = a.status === 'priced' ? 0 : 1;
      const bp = b.status === 'priced' ? 0 : 1;
      return ap - bp;
    });
  }

  function updateResultMeta(input, sim) {
    if (!els.resultMeta) return;
    els.resultMeta.textContent =
      audienceLabel(input.audience) +
      '・' +
      input.headcount +
      '人・' +
      cycleLabel(input.cycle) +
      ' の試算結果（' +
      resultCount(sim) +
      '件）';
  }

  function buildCopyText(data, input, sim, catName) {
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
    lines.push('試算結果: ' + resultCount(sim) + '件');
    lines.push('');
    for (const cat of sim.categories) {
      lines.push(catName[cat] || cat);
      const rows = categoryRows(sim, cat);
      if (!rows.length) {
        lines.push('  該当するプランはありません。');
        continue;
      }
      for (const row of rows) {
        lines.push(row.name + ' ／ ' + row.plan);
        lines.push('  月額 ' + row.displayMonthly + ' ／ 年額 ' + row.displayAnnual);
        lines.push('  税区分: ' + row.taxLabel);
      }
      lines.push('');
    }
    lines.push('試算は概算です。オプション・キャンペーン・契約条件により実際の請求額は異なります。');
    lines.push('https://tools.nexeed-lab.com/');
    return lines.join('\n');
  }

  function candidateKey(input) {
    return JSON.stringify(input);
  }

  function renderCandidates(data, affiliate, input, sim, catName) {
    let html = '';

    for (const cat of sim.categories) {
      const rows = categoryRows(sim, cat);
      html += '<h3>' + (catName[cat] || cat) + '</h3>';
      html += '<div class="sim-cards">';
      if (!rows.length) {
        html += '<p class="note">該当するプランはありません。</p>';
      }
      const groups = groupRowsByService(rows, data);
      for (const group of groups) {
        html +=
          '<article class="sim-card sim-service" data-service-id="' +
          esc(group.serviceId) +
          '" data-cat="' +
          esc(cat) +
          '">';
        html += '<h4>' + esc(group.name) + '</h4>';
        for (const item of group.items) {
          const row = item.row;
          const plan = item.plan;
          html += '<div class="sim-plan" data-plan-id="' + esc(row.planId) + '">';
          html += '<p class="sim-plan-name">' + esc(row.plan) + '</p>';
          html += offerBadges(plan);
          if (row.status === 'priced') {
            html +=
              '<p class="price' +
              (row.tax === 'included' ? ' tax-included' : '') +
              '">月額 ' +
              esc(row.displayMonthly) +
              ' ／ 年額 ' +
              esc(row.displayAnnual) +
              '</p>';
          } else {
            html += '<p class="price">' + esc(row.displayMonthly) + '</p>';
          }
          html += '<p class="note">税区分: ' + esc(row.taxLabel) + '</p>';
          if (row.notes && row.notes.length) {
            const notes = row.notes
              .filter((n) => n !== row.displayMonthly)
              .filter((n) => n.indexOf('公式にキャンペーン記載あり') !== 0)
              .slice(0, 3);
            if (notes.length) html += '<p class="note">' + esc(notes.join(' / ')) + '</p>';
          }
          html += '</div>';
        }
        html += sourceLinks(
          group.plan,
          affiliate,
          group.items.map((item) => item.plan),
        );
        html += '</article>';
      }
      html += '</div>';
    }

    html += '<p class="note">' + (Engine.HEADCOUNT_NOTES[input.categories[0]] || '') + '</p>';
    if (input.categories.length > 1) {
      html += '<p class="note">人数の意味は分野ごとに異なります。会計は利用者、勤怠は従業員、チャットはユーザーとして公式条件に当てています。</p>';
    }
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

  function render(data, affiliate, input, rebuildCandidates) {
    const sim = Engine.simulate(data, input);
    const catName = Object.fromEntries((data.categories || []).map((c) => [c.id, c.name]));
    updateResultMeta(input, sim);
    if (rebuildCandidates) renderCandidates(data, affiliate, input, sim, catName);
    lastCopyText = buildCopyText(data, input, sim, catName);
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
          btn.textContent = '試算結果をコピー';
        }, 1800);
      }
    } catch {
      if (btn) btn.textContent = 'コピーできませんでした';
    }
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
    if (ev.target && ev.target.closest && ev.target.closest('[data-sim-out]')) return;
    run();
  });
  root.addEventListener('click', (ev) => {
    const quick = ev.target.closest('[data-headcount]');
    if (quick && root.contains(quick)) {
      syncHeadcount(quick.getAttribute('data-headcount'), 'quick');
      run();
    }
  });

  bindAccordion();
  if (els.copyBtn) els.copyBtn.addEventListener('click', copyEstimate);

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
