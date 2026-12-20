(function () {
  const root = document.getElementById('simulator');
  if (!root || !window.ToolsEngine) return;

  const Engine = window.ToolsEngine;
  const dataUrl = root.getAttribute('data-pricing') || '/pricing-data.json';
  const affiliateUrl = root.getAttribute('data-affiliate') || '/affiliate-links.json';
  const lockedCategory = root.getAttribute('data-category') || '';

  const els = {
    audience: root.querySelector('[name="audience"]'),
    headcount: root.querySelector('[name="headcount"]'),
    cycle: root.querySelector('[name="cycle"]'),
    cats: [...root.querySelectorAll('[name="category"]')],
    feats: [...root.querySelectorAll('[name="feature"]')],
    jobcan: [...root.querySelectorAll('[name="jobcan"]')],
    out: root.querySelector('[data-sim-out]'),
  };

  function selected(list) {
    return list.filter((el) => el.checked).map((el) => el.value);
  }

  function esc(s) {
    return String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  function readInput() {
    const categories = lockedCategory ? [lockedCategory] : selected(els.cats);
    return {
      audience: els.audience ? els.audience.value : 'corporate',
      headcount: Math.max(1, Number(els.headcount && els.headcount.value) || 1),
      cycle: els.cycle ? els.cycle.value : 'annual',
      categories: categories.length ? categories : ['accounting'],
      features: selected(els.feats),
      jobcanFeatures: selected(els.jobcan),
    };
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
        '<p><a href="' +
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
        '</a></p>'
      );
    }
    return (
      '<p><a href="' +
      esc(plan.pricingUrl) +
      '" rel="noopener noreferrer">公式料金ページ（確認日: ' +
      esc(plan.checkedAt) +
      '）</a></p>'
    );
  }

  function render(data, affiliate, input) {
    const sim = Engine.simulate(data, input);
    const catName = Object.fromEntries((data.categories || []).map((c) => [c.id, c.name]));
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
        html += '<article class="sim-card">';
        html += '<h4>' + esc(row.name) + ' ／ ' + esc(row.plan) + '</h4>';
        if (row.status === 'priced') {
          html += '<p class="price' + (row.tax === 'included' ? ' tax-included' : '') + '">月額 ' + esc(row.displayMonthly) + ' ／ 年額 ' + esc(row.displayAnnual) + '</p>';
        } else {
          html += '<p class="price">' + esc(row.displayMonthly) + '</p>';
        }
        html += '<p>税区分: ' + esc(row.taxLabel) + '</p>';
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
    html += '<p>上の表は分野ごとの候補です。無料プランがある分野では 0円の候補が含まれます。契約するプランを表から選び、その金額を足して判断してください。最安値の自動合計は出していません。</p>';
    if (input.categories.length > 1) {
      const mf = data.plans.find((p) => p.id === 'mf-corp-small');
      if (mf && input.audience === 'corporate' && input.headcount <= 3) {
        const one = Engine.calculatePlan(mf, { headcount: input.headcount, cycle: input.cycle, categories: input.categories });
        html += '<p class="note">マネーフォワード クラウドのスモールビジネスプランを会計・請求書・勤怠で併用する場合、基本料金は1回だけです。いまの人数・サイクルでは月額 ' + esc(one.displayMonthly) + '、年額 ' + esc(one.displayAnnual) + ' です。分野ごとに足すと基本料金が重複します。</p>';
      } else if (mf && input.audience === 'corporate') {
        const one = Engine.calculatePlan(byPlan(data, input.headcount <= 1 ? 'mf-corp-hitori' : 'mf-corp-business'), {
          headcount: input.headcount,
          cycle: input.cycle,
          categories: input.categories,
        });
        html += '<p class="note">マネーフォワード クラウドの共通プランは、複数分野で併用しても基本料金は1回だけです。試算例: ' + esc(one.name) + ' ' + esc(one.plan) + ' は月額 ' + esc(one.displayMonthly) + '、年額 ' + esc(one.displayAnnual) + '。</p>';
      }
    }
    html += '<p class="note">試算は概算です。オプション・キャンペーン・契約条件により実際の請求額は異なります。掲載順位は料金の計算結果であり、報酬の有無では変えていません。</p>';
    els.out.innerHTML = html;
  }

  Promise.all([
    fetch(dataUrl).then((r) => r.json()),
    fetch(affiliateUrl)
      .then((r) => r.json())
      .catch(() => ({ links: {} })),
  ])
    .then(([data, affiliate]) => {
      const run = () => render(data, affiliate, readInput());
      root.addEventListener('input', run);
      root.addEventListener('change', run);
      run();
    })
    .catch(() => {
      els.out.innerHTML = '<p class="warn">料金データを読み込めませんでした。</p>';
    });
})();
