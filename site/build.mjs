import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';
import {
  calculatePlan,
  extraPriceView,
  isMfSharedPlan,
  isStale,
  listPriceView,
  planCategories,
} from './lib/engine.mjs';
import {
  analyticsBeaconHtml,
  analyticsPrivacyIssue,
  sourceGroupHtml,
  tableSourceCellHtml,
  validateAffiliateLinks,
} from './lib/affiliate.mjs';
import { groupPlansByService, offerBadgesHtml } from './lib/offers.mjs';
import {
  amazonDisclosureHtml,
  amazonSectionHtml,
  categoryKeyForService,
  homeFeaturedItems,
  itemsForCategory,
  validateAmazonAssociates,
} from './lib/amazon.mjs';

const ROOT = import.meta.dirname;
const DIST = path.join(ROOT, 'dist');
const CHECKED_AT = '2026-12-20';
const ORIGIN_FALLBACK = 'https://tools.nexeed-lab.com';
const OG_IMAGE_PATH = '/img/og/site.png';
let ASSETS = { css: '', engine: '', sim: '' };

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeFile(file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contents);
}

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function parseFrontMatter(raw) {
  if (!raw.startsWith('---\n')) return { data: {}, body: raw };
  const end = raw.indexOf('\n---\n', 4);
  if (end < 0) return { data: {}, body: raw };
  const data = {};
  for (const line of raw.slice(4, end).split('\n')) {
    const i = line.indexOf(':');
    if (i < 0) continue;
    data[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { data, body: raw.slice(end + 5) };
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const from = path.join(src, name);
    const to = path.join(dest, name);
    if (fs.statSync(from).isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

function assertPricing(data) {
  if (!data.plans || data.plans.length !== 61) {
    throw new Error(`pricing-data.json のプラン数が 61 ではありません: ${data.plans ? data.plans.length : 0}`);
  }
  for (const plan of data.plans) {
    if (!plan.pricingUrl || !/^https:\/\//.test(plan.pricingUrl)) {
      throw new Error(`${plan.id}: pricingUrl がありません`);
    }
    if (!plan.checkedAt) throw new Error(`${plan.id}: checkedAt がありません`);
    if (plan.checkedAt !== CHECKED_AT) {
      throw new Error(`${plan.id}: checkedAt が ${CHECKED_AT} ではありません`);
    }
  }
}

function engineBrowserSource() {
  const src = ['lib/engine.mjs', 'lib/offers.mjs']
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join('\n');
  const exported = [];
  const body = src.replace(/^export /gm, '');
  for (const m of src.matchAll(/^export (?:async )?(?:function|const|let|class) ([A-Za-z0-9_]+)/gm)) {
    exported.push(m[1]);
  }
  return `${body}\nwindow.ToolsEngine = { ${exported.join(', ')} };\n`;
}

function navHtml(site, current) {
  const cats = site.categories
    .map((c) => `<a href="/${c.slug}/"${current === c.slug ? ' aria-current="page"' : ''}>${esc(c.name)}</a>`)
    .join('');
  const toolsCurrent = current === 'tools' ? ' aria-current="page"' : '';
  return `${cats}<a href="/tools/"${toolsCurrent}>ツール一覧</a>`;
}

function footerHtml(site) {
  const cats = site.categories.map((c) => `<a href="/${c.slug}/">${esc(c.name)}</a>`).join('');
  const pages = site.nav.map((n) => `<a href="${n.path}">${esc(n.label)}</a>`).join('');
  return `${cats}<a href="/tools/">ツール一覧</a>${pages}`;
}

function crumbs(items) {
  const parts = items.map((it, i) =>
    i < items.length - 1 ? `<a href="${it.path}">${esc(it.label)}</a><span>›</span>` : `<span>${esc(it.label)}</span>`,
  );
  return `<nav class="crumbs" aria-label="パンくず">${parts.join('')}</nav>`;
}

function jsonLd(obj) {
  return JSON.stringify(obj).replaceAll('<', '\\u003c');
}

function siteGraph(site, pageNodes) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${site.origin}/#website`,
        name: site.name,
        url: `${site.origin}/`,
        description: site.description,
        inLanguage: site.lang || 'ja',
        publisher: { '@id': `${site.origin}/#organization` },
      },
      {
        '@type': 'Organization',
        '@id': `${site.origin}/#organization`,
        name: 'Nexeed Lab',
        url: 'https://nexeed-lab.com/',
      },
      ...pageNodes,
    ],
  };
}

function assetHash(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
}

function layout(site, page, assets = ASSETS) {
  const tpl = fs.readFileSync(path.join(ROOT, 'templates/base.html'), 'utf8');
  const canonical = `${site.origin}${page.path}`;
  const ogImage = `${site.origin}${OG_IMAGE_PATH}`;
  return tpl
    .replaceAll('{{lang}}', site.lang)
    .replaceAll('{{title}}', esc(page.title))
    .replaceAll('{{description}}', esc(page.description))
    .replaceAll('{{canonical}}', canonical)
    .replaceAll('{{robots}}', page.robots || '')
    .replaceAll('{{ogType}}', page.ogType || 'website')
    .replaceAll('{{ogImage}}', ogImage)
    .replaceAll('{{siteName}}', esc(site.name))
    .replaceAll('{{jsonLd}}', jsonLd(page.jsonLd))
    .replaceAll('{{nav}}', navHtml(site, page.navCurrent || ''))
    .replaceAll('{{fnav}}', footerHtml(site))
    .replaceAll('{{breadcrumb}}', page.breadcrumb || '')
    .replaceAll('{{content}}', page.content)
    .replaceAll('{{disclaimer}}', esc(site.disclaimer))
    .replaceAll('{{amazonDisclosure}}', esc(site.amazonDisclosure || ''))
    .replaceAll('{{analytics}}', analyticsBeaconHtml(site, esc))
    .replaceAll('{{year}}', '2026')
    .replaceAll('{{cssV}}', assets.css)
    .replaceAll('{{checkedAt}}', esc(site.checkedAt))
    .replaceAll('{{bodyClass}}', page.bodyClass || 'page-inner');
}

function metaStripHtml(site) {
  return `<p class="meta-strip">
    <span>PR・広告を含む場合があります</span>
    <span>公式料金確認日: ${esc(site.checkedAt)}</span>
    <span>税込表示（概算）</span>
  </p>`;
}

function legalNotesHtml(site) {
  return `<details class="legal-fold">
    <summary>前提条件・注記</summary>
    <aside class="legal-notes">
    <p>${esc(site.prLabel)}</p>
    <p>料金確認日: ${esc(site.checkedAt)}。${esc(site.disclaimer)}</p>
    <p>公式が税抜と記載している料金は、消費税10%を加えた税込金額です。公式税抜の金額は各金額の注記に残しています。公式が税込の料金は、その金額のままです。公式ページに税区分の記載がない料金は金額を変えず、「公式ページに税区分記載なし」と示します。</p>
    ${amazonDisclosureHtml(site.amazonDisclosure, esc)}
  </aside>
  </details>`;
}

function consultCta(site) {
  return `<aside class="cta consult-card">
    <h2>導入前の整理を相談する</h2>
    <p>ツール選定や業務フローの整理は Nexeed Lab で相談できます。</p>
    <p class="note">試算は公式料金からの概算です。導入効果を保証するものではありません。</p>
    <p><a class="btn" href="${site.consultUrl}">Nexeed Lab を見る</a></p>
  </aside>`;
}

function staleHtmlFor(plan) {
  return isStale(plan.checkedAt, new Date().toISOString().slice(0, 10))
    ? '<p class="warn">情報が古い可能性があります（確認日から90日超）。</p>'
    : '';
}

function sourcesHtml(plans, affiliate) {
  return `<div class="source-list">${groupPlansByService(plans)
    .map((group) => {
      const stale = group.plans.some((plan) => staleHtmlFor(plan))
        ? '<p class="warn">情報が古い可能性があります（確認日から90日超）。</p>'
        : '';
      return sourceGroupHtml(group, affiliate, esc, stale);
    })
    .join('')}</div>`;
}

function taxCellHtml(plan) {
  if (plan.tax === 'excluded') return '税込<span class="tax-note">公式税抜から10%換算</span>';
  if (plan.tax === 'included') return '税込<span class="tax-note">公式の税込価格</span>';
  return '記載なし<span class="tax-note">公式ページに税区分記載なし</span>';
}

function priceCellHtml(plan) {
  const view = listPriceView(plan);
  const main = view.lines.map((line) => `<span class="price-line">${esc(line)}</span>`).join('');
  const note = view.note ? `<span class="tax-note">${esc(view.note)}</span>` : '';
  return `${main}${note}`;
}

function planMeta(plan) {
  const mf = isMfSharedPlan(plan)
    ? '<br><span class="note">共通プラン。同じ基本料金で会計・請求書・経費・勤怠などを利用できます。</span>'
    : '';
  const included =
    plan.includedUsers == null ? '—' : plan.includedUsers === 0 ? '基本料金に含まない（0人）' : `${plan.includedUsers}人`;
  const extraView = extraPriceView(plan);
  const extra = extraView.note
    ? `${esc(extraView.text)}<span class="tax-note">${esc(extraView.note)}</span>`
    : esc(extraView.text);
  const free = plan.freePlan ? 'あり' : '—';
  return { mf, included, extra, free };
}

function comparisonCards(plans, affiliate) {
  return `<div class="compare-cards">${groupPlansByService(plans)
    .map((group) => {
      const cards = group.plans
        .map((plan) => {
          const meta = planMeta(plan);
          return `<article class="compare-card">
        <p class="compare-plan">${esc(plan.plan)}</p>
        ${offerBadgesHtml(plan, esc)}
        ${meta.mf ? `<p>${meta.mf.replace('<br>', '')}</p>` : ''}
        <dl>
          <div><dt>公式料金</dt><dd>${priceCellHtml(plan)}</dd></div>
          <div><dt>税区分</dt><dd>${taxCellHtml(plan)}</dd></div>
          <div><dt>含む人数</dt><dd>${esc(meta.included)}</dd></div>
          <div><dt>追加単価</dt><dd>${meta.extra}</dd></div>
          <div><dt>無料プラン</dt><dd>${esc(meta.free)}</dd></div>
        </dl>
        <p class="compare-official"><a href="${esc(plan.pricingUrl)}" rel="noopener noreferrer">${esc(plan.name)}の公式料金</a></p>
      </article>`;
        })
        .join('');
      const sponsored = Boolean(affiliate && affiliate.links && affiliate.links[group.serviceId]);
      return `<section class="compare-service${sponsored ? ' is-pr' : ''}" data-service-id="${esc(group.serviceId)}">
        <h3>${esc(group.name)}${sponsored ? ' <span class="pr-mark">PR</span>' : ''}</h3>
        ${cards}
        <div class="compare-source">${tableSourceCellHtml(group.plans[0], affiliate, esc)}</div>
      </section>`;
    })
    .join('')}</div>`;
}

function comparisonTable(plans, affiliate) {
  const rows = plans
    .map((plan) => {
      const meta = planMeta(plan);
      return `<tr>
        <td>${esc(plan.name)}${meta.mf}${offerBadgesHtml(plan, esc)}</td>
        <td>${esc(plan.plan)}</td>
        <td>${priceCellHtml(plan)}</td>
        <td>${taxCellHtml(plan)}</td>
        <td>${esc(meta.included)}</td>
        <td>${meta.extra}</td>
        <td>${esc(meta.free)}</td>
        <td>${tableSourceCellHtml(plan, affiliate, esc)}</td>
      </tr>`;
    })
    .join('');
  return `<div class="table-wrap"><table>
    <thead><tr><th>サービス</th><th>プラン</th><th>公式料金</th><th>税区分</th><th>含む人数</th><th>追加単価</th><th>無料プラン</th><th>出典</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>
  ${comparisonCards(plans, affiliate)}`;
}

const CAT_SHORT = {
  accounting: '会計',
  invoice_expense: '請求・経費',
  attendance: '勤怠',
  chat_groupware: 'チャット',
};

const CAT_ICONS = {
  accounting:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="8.01" y2="11"/><line x1="12" y1="11" x2="12.01" y2="11"/><line x1="16" y1="11" x2="16.01" y2="11"/><line x1="8" y1="15" x2="8.01" y2="15"/><line x1="12" y1="15" x2="12.01" y2="15"/><line x1="16" y1="15" x2="16.01" y2="18"/></svg>',
  invoice_expense:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8M8 11h8M8 15h5"/></svg>',
  attendance:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
  chat_groupware:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
};

function step1CardHtml() {
  return `<div class="step1-card sim-panel">
        <div class="step1-head">
          <span>STEP 1：利用人数をスライド</span>
          <strong data-headcount-label>5人</strong>
        </div>
        <div class="headcount-block">
          <div class="headcount-top">
            <label class="field-label" for="headcount">利用人数</label>
            <div class="headcount-inputs">
              <input id="headcount" name="headcount" type="number" min="1" value="5" inputmode="numeric">
              <span>人</span>
            </div>
          </div>
          <input id="headcount-range" type="range" min="1" max="50" value="5" aria-label="利用人数スライダー" style="--pct: 8.163%">
          <div class="quick-heads" role="group" aria-label="よく使う人数">
            <button type="button" data-headcount="1">1人</button>
            <button type="button" data-headcount="5" aria-pressed="true">5人</button>
            <button type="button" data-headcount="10">10人</button>
            <button type="button" data-headcount="30">30人</button>
            <button type="button" data-headcount="50">50人</button>
          </div>
        </div>
        <div class="step1-toggles">
          <fieldset class="seg">
            <legend>事業形態</legend>
            <div class="tog-row">
              <label><input type="radio" name="audience" value="corporate" checked> 法人</label>
              <label><input type="radio" name="audience" value="sole_proprietor"> 個人事業主</label>
            </div>
          </fieldset>
          <fieldset class="seg">
            <legend>支払サイクル</legend>
            <div class="tog-row">
              <label><input type="radio" name="cycle" value="annual" checked> 年払い（お得）</label>
              <label><input type="radio" name="cycle" value="monthly"> 月払い</label>
            </div>
          </fieldset>
        </div>
      </div>`;
}

function categoryTapsHtml(site, categoryId) {
  return `<div class="cat-taps" role="radiogroup" aria-label="見積もりたい業務分野">
    ${site.categories
      .map((c) => {
        const checked = !categoryId ? c.id === 'accounting' : c.id === categoryId;
        const disabled = categoryId && c.id !== categoryId ? ' disabled' : '';
        return `<label class="cat-tap">
          <input type="radio" name="category" value="${c.id}"${checked ? ' checked' : ''}${disabled}>
          <span class="cat-tap__icon">${CAT_ICONS[c.id] || ''}</span>
          <span>
            <h3><span class="cat-full">${esc(c.name)}</span><span class="cat-short">${esc(CAT_SHORT[c.id] || c.name)}</span></h3>
            <p data-cat-min="${c.id}">税込最安目安を計算中</p>
            <a class="cat-more" href="/${c.slug}/">比較表を見る</a>
          </span>
        </label>`;
      })
      .join('')}
  </div>`;
}

function simulatorHtml(site, categoryId, assets = ASSETS) {
  const showJobcan = !categoryId || categoryId === 'attendance';
  const isHome = !categoryId;
  const hero = isHome
    ? `<div class="hero-band">
      <div class="hero-copy">
        <span class="hero-kicker">3ステップで公式料金を試算</span>
        <h1>人数スライダーを動かすと、公式料金から税込の月額・年額がわかります。</h1>
        <p class="lead">確認日つきの公式料金表だけを使い、人数と支払サイクルから月額・年額の目安を自動試算します。</p>
      </div>
      ${step1CardHtml()}
    </div>`
    : `<div class="sim-panel-wrap">${step1CardHtml()}
        <h2>人数×機能別 月額・年額シミュレーター</h2>
        <p class="sim-lead">条件を変えると、公式料金に基づく各ツールの月額・年額（税込）がすぐに更新されます。</p>
      </div>`;
  return `<section class="sim${isHome ? ' sim-home' : ''}" id="simulator" data-pricing="/pricing-data.json" data-affiliate="/affiliate-links.json"${categoryId ? ` data-category="${categoryId}"` : ''}${isHome ? ' data-single-category="true"' : ''}>
    ${hero}
    <div class="sim-body">
      <p class="step-label">STEP 2：見積もりたい業務分野をタップ</p>
      ${categoryTapsHtml(site, categoryId)}
      <details class="sim-more">
        <summary>詳細条件（必須機能で絞り込み）</summary>
        <div class="acc-panel">
          <div class="acc-inner">
            <p class="field-label">必須機能で絞り込み</p>
            <div class="checks">
              <label><input type="checkbox" name="feature" value="経費精算"> 経費精算</label>
              <label><input type="checkbox" name="feature" value="請求書"> 請求書発行</label>
              <label><input type="checkbox" name="feature" value="電話サポート"> 電話サポート</label>
              <label><input type="checkbox" name="feature" value="シフト管理"> シフト管理</label>
            </div>
            <div data-jobcan-panel${showJobcan ? '' : ' hidden'}>
              <p class="field-label">ジョブカン勤怠管理の機能数</p>
              <div class="checks">
                <label><input type="checkbox" name="jobcan" value="出勤管理" checked> 出勤管理</label>
                <label><input type="checkbox" name="jobcan" value="シフト管理"> シフト管理</label>
                <label><input type="checkbox" name="jobcan" value="休暇・申請管理"> 休暇・申請管理</label>
                <label><input type="checkbox" name="jobcan" value="工数管理"> 工数管理</label>
              </div>
            </div>
          </div>
        </div>
      </details>
      <div class="sim-stage">
        <div class="sim-result-head" id="sim-result">
          <p class="result-meta" data-result-meta>STEP 3：法人・5人・年払いの即見積もり結果</p>
          <button type="button" class="copy-btn" data-copy-estimate>試算結果をコピー</button>
        </div>
        <p class="note">すべて税込概算。詳細な前提条件・注記・全プラン内訳は各カード内で確認できます。</p>
        <div class="sim-result" data-sim-out></div>
      </div>
    </div>
  </section>
  <script src="/engine.js?v=${assets.engine}"></script>
  <script src="/simulator.js?v=${assets.sim}"></script>`;
}

function plansForCategory(data, categoryId) {
  return data.plans.filter((p) => planCategories(p).includes(categoryId));
}

function categoryCards(site) {
  return `<div class="cards">
    ${site.categories
      .map((c) => `<article class="card"><h3><a href="/${c.slug}/">${esc(c.name)}</a></h3><p>${esc(c.description)}</p></article>`)
      .join('')}
  </div>`;
}

function build() {
  const site = readJson(path.join(ROOT, 'content/site.json'));
  const data = readJson(path.join(ROOT, 'data/pricing-data.json'));
  const affiliate = readJson(path.join(ROOT, 'data/affiliate-links.json'));
  const amazon = readJson(path.join(ROOT, 'data/amazon-associates.json'));
  const privacyRaw = fs.readFileSync(path.join(ROOT, 'content/pages/privacy.md'), 'utf8');
  site.origin = site.origin || ORIGIN_FALLBACK;
  site.amazonDisclosure = amazon.disclosure;
  assertPricing(data);
  validateAffiliateLinks(affiliate, data);
  validateAmazonAssociates(amazon, site);
  const analyticsIssue = analyticsPrivacyIssue(site, privacyRaw);
  if (analyticsIssue) throw new Error(analyticsIssue);
  analyticsBeaconHtml(site, esc);

  const ogFile = path.join(ROOT, 'public', OG_IMAGE_PATH.replace(/^\//, ''));
  if (!fs.existsSync(ogFile)) {
    throw new Error(`OGP画像がありません: ${OG_IMAGE_PATH}`);
  }

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });
  copyDir(path.join(ROOT, 'public'), DIST);
  writeFile(path.join(DIST, 'pricing-data.json'), JSON.stringify(data));
  writeFile(path.join(DIST, 'affiliate-links.json'), JSON.stringify(affiliate));
  writeFile(path.join(DIST, 'engine.js'), engineBrowserSource());
  ASSETS = {
    css: assetHash(path.join(DIST, 'styles.css')),
    engine: assetHash(path.join(DIST, 'engine.js')),
    sim: assetHash(path.join(DIST, 'simulator.js')),
  };

  const urls = [];

  const homeJson = siteGraph(site, [
    { '@type': 'WebPage', name: site.name, url: `${site.origin}/`, description: site.description },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [{ '@type': 'ListItem', position: 1, name: 'ホーム', item: `${site.origin}/` }],
    },
  ]);
  const homeContent = `
    ${metaStripHtml(site)}
    ${simulatorHtml(site, '')}
    <div class="home-below">
    ${legalNotesHtml(site)}
    ${amazonSectionHtml(homeFeaturedItems(amazon), amazon, esc)}
    ${consultCta(site)}
    </div>
  `;
  writeFile(
    path.join(DIST, 'index.html'),
    layout(site, {
      path: '/',
      title: `${site.name}｜${site.tagline}`,
      description: site.description,
      bodyClass: 'page-home',
      content: homeContent,
      jsonLd: homeJson,
    }),
  );
  urls.push('/');

  for (const cat of site.categories) {
    const leadPath = path.join(ROOT, 'content/categories', `${cat.slug}.md`);
    const lead = fs.existsSync(leadPath) ? marked.parse(fs.readFileSync(leadPath, 'utf8')) : '';
    const plans = plansForCategory(data, cat.id);
    const sources = sourcesHtml(plans, affiliate);
    const content = `
      <h1>${esc(cat.name)}の公式料金比較</h1>
      ${metaStripHtml(site)}
      <div class="lead">${lead}</div>
      <h2>公式料金の比較表</h2>
      ${comparisonTable(plans, affiliate)}
      ${simulatorHtml(site, cat.id)}
      <h2>公式出典</h2>
      ${sources}
      ${legalNotesHtml(site)}
      ${amazonSectionHtml(itemsForCategory(amazon, cat.slug), amazon, esc)}
      ${consultCta(site)}
    `;
    const pagePath = `/${cat.slug}/`;
    writeFile(
      path.join(DIST, cat.slug, 'index.html'),
      layout(site, {
        path: pagePath,
        title: cat.title,
        description: cat.description,
        navCurrent: cat.slug,
        breadcrumb: crumbs([
          { path: '/', label: 'ホーム' },
          { path: pagePath, label: cat.name },
        ]),
        content,
        jsonLd: siteGraph(site, [
          { '@type': 'WebPage', name: cat.title, url: `${site.origin}${pagePath}`, description: cat.description },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${site.origin}/` },
              { '@type': 'ListItem', position: 2, name: cat.name, item: `${site.origin}${pagePath}` },
            ],
          },
        ]),
      }),
    );
    urls.push(pagePath);
  }

  const services = data.services || [];
  writeFile(
    path.join(DIST, 'tools', 'index.html'),
    layout(site, {
      path: '/tools/',
      title: `ツール一覧｜${site.name}`,
      description: '掲載している業務ツールの公式料金ページ一覧です。',
      navCurrent: 'tools',
      breadcrumb: crumbs([
        { path: '/', label: 'ホーム' },
        { path: '/tools/', label: 'ツール一覧' },
      ]),
      content: `<h1>ツール一覧</h1>${metaStripHtml(site)}<ul class="tool-list">${services
        .map((s) => `<li class="tool-card"><h3><a href="/tools/${s.serviceId}/">${esc(s.name)}</a></h3><p>公式料金を確認日つきで掲載しています。</p></li>`)
        .join('')}</ul>${legalNotesHtml(site)}`,
      jsonLd: siteGraph(site, [
        { '@type': 'WebPage', name: 'ツール一覧', url: `${site.origin}/tools/` },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${site.origin}/` },
            { '@type': 'ListItem', position: 2, name: 'ツール一覧', item: `${site.origin}/tools/` },
          ],
        },
      ]),
    }),
  );
  urls.push('/tools/');

  for (const svc of services) {
    const plans = data.plans.filter((p) => p.serviceId === svc.serviceId);
    const cat = site.categories.find((c) => c.id === svc.category);
    const content = `
      <h1>${esc(svc.name)}の公式料金</h1>
      ${metaStripHtml(site)}
      ${comparisonTable(plans, affiliate)}
      <h2>公式出典</h2>
      ${sourcesHtml(plans, affiliate)}
      <details class="legal-fold">
        <summary>5人・年払いの試算内訳</summary>
        <ul class="sample-lines">
        ${plans
          .map((p) => {
            const sample = calculatePlan(p, { headcount: 5, cycle: 'annual', categories: planCategories(p) });
            return `<li>${esc(p.plan)}: ${esc(sample.displayMonthly)} / ${esc(sample.displayAnnual)}</li>`;
          })
          .join('')}
        </ul>
      </details>
      ${legalNotesHtml(site)}
      ${amazonSectionHtml(itemsForCategory(amazon, categoryKeyForService(site, svc.category)), amazon, esc)}
      ${consultCta(site)}
    `;
    const pagePath = `/tools/${svc.serviceId}/`;
    writeFile(
      path.join(DIST, 'tools', svc.serviceId, 'index.html'),
      layout(site, {
        path: pagePath,
        title: `${svc.name}の公式料金｜${site.name}`,
        description: `${svc.name}の公式料金を確認日つきで掲載します。`,
        breadcrumb: crumbs([
          { path: '/', label: 'ホーム' },
          { path: cat ? `/${cat.slug}/` : '/', label: cat ? cat.name : '分野' },
          { path: pagePath, label: svc.name },
        ]),
        content,
        jsonLd: siteGraph(site, [
          {
            '@type': 'WebPage',
            name: svc.name,
            url: `${site.origin}${pagePath}`,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${site.origin}/` },
              { '@type': 'ListItem', position: 2, name: cat ? cat.name : '分野', item: `${site.origin}${cat ? `/${cat.slug}/` : '/'}` },
              { '@type': 'ListItem', position: 3, name: svc.name, item: `${site.origin}${pagePath}` },
            ],
          },
        ]),
      }),
    );
    urls.push(pagePath);
  }

  for (const slug of ['about', 'privacy']) {
    const raw = fs.readFileSync(path.join(ROOT, 'content/pages', `${slug}.md`), 'utf8');
    const { data: fm, body } = parseFrontMatter(raw);
    const pagePath = `/${slug}/`;
    writeFile(
      path.join(DIST, slug, 'index.html'),
      layout(site, {
        path: pagePath,
        title: `${fm.title}｜${site.name}`,
        description: fm.description,
        breadcrumb: crumbs([
          { path: '/', label: 'ホーム' },
          { path: pagePath, label: fm.title },
        ]),
        content: `<article class="post page-card"><h1>${esc(fm.title)}</h1>${metaStripHtml(site)}${marked.parse(body)}</article>${legalNotesHtml(site)}`,
        jsonLd: siteGraph(site, [
          {
            '@type': 'WebPage',
            name: fm.title,
            url: `${site.origin}${pagePath}`,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${site.origin}/` },
              { '@type': 'ListItem', position: 2, name: fm.title, item: `${site.origin}${pagePath}` },
            ],
          },
        ]),
      }),
    );
    urls.push(pagePath);
  }

  const sitemapBody = `
    <h1>サイトマップ</h1>
    ${metaStripHtml(site)}
    <ul>
      <li><a href="/">トップ</a></li>
      ${site.categories.map((c) => `<li><a href="/${c.slug}/">${esc(c.name)}</a></li>`).join('')}
      <li><a href="/tools/">ツール一覧</a></li>
      ${services.map((s) => `<li><a href="/tools/${s.serviceId}/">${esc(s.name)}</a></li>`).join('')}
      <li><a href="/about/">運営者情報</a></li>
      <li><a href="/privacy/">プライバシーポリシー</a></li>
    </ul>
  `;
  writeFile(
    path.join(DIST, 'sitemap', 'index.html'),
    layout(site, {
      path: '/sitemap/',
      title: `サイトマップ｜${site.name}`,
      description: '業務ツール見積もり帳のページ一覧です。',
      breadcrumb: crumbs([
        { path: '/', label: 'ホーム' },
        { path: '/sitemap/', label: 'サイトマップ' },
      ]),
      content: sitemapBody,
      jsonLd: siteGraph(site, [
        { '@type': 'WebPage', name: 'サイトマップ', url: `${site.origin}/sitemap/` },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${site.origin}/` },
            { '@type': 'ListItem', position: 2, name: 'サイトマップ', item: `${site.origin}/sitemap/` },
          ],
        },
      ]),
    }),
  );
  urls.push('/sitemap/');

  writeFile(
    path.join(DIST, '404.html'),
    layout(site, {
      path: '/404.html',
      title: `ページが見つかりません｜${site.name}`,
      description: '指定されたページは見つかりませんでした。',
      robots: '<meta name="robots" content="noindex">',
      content: '<h1>ページが見つかりません</h1><p><a href="/">トップへ戻る</a></p>',
      jsonLd: siteGraph(site, [{ '@type': 'WebPage', name: '404' }]),
    }),
  );

  const sitemapXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${site.origin}${u === '/' ? '/' : u}</loc></url>`).join('\n') +
    `\n</urlset>\n`;
  writeFile(path.join(DIST, 'sitemap.xml'), sitemapXml);
  writeFile(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.origin}/sitemap.xml\n`);

  console.log(`built ${urls.length} pages into dist/`);
}

build();
