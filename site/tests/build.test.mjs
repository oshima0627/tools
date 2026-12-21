import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.join(import.meta.dirname, '..');
const dist = path.join(root, 'dist');

test('build succeeds and writes required files', () => {
  const r = spawnSync(process.execPath, ['build.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  const required = [
    'index.html',
    'accounting/index.html',
    'invoice-expense/index.html',
    'attendance/index.html',
    'chat-groupware/index.html',
    'about/index.html',
    'privacy/index.html',
    'sitemap/index.html',
    'sitemap.xml',
    'robots.txt',
    '404.html',
    'styles.css',
    'simulator.js',
    'engine.js',
    'pricing-data.json',
    'affiliate-links.json',
    'tools/index.html',
    'img/og/site.png',
    '_headers',
  ];
  for (const file of required) {
    assert.equal(fs.existsSync(path.join(dist, file)), true, file);
  }
});

test('category pages cite official sources, tax labels, PR, JSON-LD, and Nexeed Lab', () => {
  const html = fs.readFileSync(path.join(dist, 'attendance/index.html'), 'utf8');
  assert.match(html, /公式料金ページ（確認日: 2026-12-20）|確認日: 2026-12-20/);
  assert.match(html, /税込/);
  assert.match(html, /公式ページに税区分記載なし/);
  assert.match(html, /広告・PR/);
  assert.match(html, /BreadcrumbList/);
  assert.match(html, /WebPage/);
  assert.match(html, /https:\/\/nexeed-lab.com\//);
  assert.match(html, /simulator.js/);
});

test('invoice page shows quote-only labels without fabricated amounts', () => {
  const html = fs.readFileSync(path.join(dist, 'invoice-expense/index.html'), 'utf8');
  assert.match(html, /要見積もり（公式非公開）/);
  assert.match(html, /要見積もり（公式下限: 33,000円〜・税込）/);
  assert.match(html, /公式税抜: 30,000円/);
  assert.doesNotMatch(html, /業界最安|絶対おすすめ/);
});

test('home page has the live simulator', () => {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  assert.match(html, /人数×機能別 月額・年額シミュレーター/);
  assert.match(html, /id="simulator"/);
  assert.match(html, /engine\.js\?v=[0-9a-f]{8}/);
  assert.match(html, /simulator\.js\?v=[0-9a-f]{8}/);
  assert.match(html, /styles\.css\?v=[0-9a-f]{8}/);
  assert.match(html, /data-affiliate="\/affiliate-links.json"/);
  assert.match(html, /PR・広告を含む場合があります/);
  assert.match(html, /税込表示（概算）/);
  assert.match(html, /class="legal-notes"/);
  assert.match(html, /このページには広告・PRを含む場合があります/);
});

test('税抜は税込換算し、税込と税区分記載なしは公式金額のまま出す', () => {
  const freee = fs.readFileSync(path.join(dist, 'tools/freee-accounting-corp/index.html'), 'utf8');
  assert.match(freee, /3,278円（税込）/);
  assert.match(freee, /公式税抜: 年払月あたり 2,980円/);
  assert.match(freee, /6,688円（税込）/);
  const slack = fs.readFileSync(path.join(dist, 'tools/slack/index.html'), 'utf8');
  assert.match(slack, /4,625円（公式ページに税区分記載なし）/);
  assert.doesNotMatch(slack, /5,088円/);
  const smaregi = fs.readFileSync(path.join(dist, 'tools/smaregi-timecard/index.html'), 'utf8');
  assert.match(smaregi, /2,420円（税込）/);
  assert.doesNotMatch(smaregi, /2,662円/);
  assert.match(smaregi, /二重に消費税は加えていません/);
});

test('all generated HTML includes OGP image tags and sitewide JSON-LD', () => {
  const pages = [
    'index.html',
    'accounting/index.html',
    'invoice-expense/index.html',
    'attendance/index.html',
    'chat-groupware/index.html',
    'about/index.html',
    'privacy/index.html',
    'sitemap/index.html',
    '404.html',
    'tools/index.html',
    'tools/slack/index.html',
  ];
  for (const file of pages) {
    const html = fs.readFileSync(path.join(dist, file), 'utf8');
    assert.match(html, /property="og:image" content="https:\/\/tools\.nexeed-lab\.com\/img\/og\/site\.png"/, file);
    assert.match(html, /property="og:image:width" content="1200"/, file);
    assert.match(html, /property="og:image:height" content="630"/, file);
    assert.match(html, /name="twitter:card" content="summary_large_image"/, file);
    assert.match(html, /"@type":"WebSite"/, file);
    assert.match(html, /"@type":"Organization"/, file);
    assert.match(html, /"name":"Nexeed Lab"/, file);
    assert.match(html, /https:\/\/nexeed-lab\.com\//, file);
    assert.doesNotMatch(html, /static\.cloudflareinsights\.com/, file);
  }
});

test('OGP image is 1200x630 PNG and cache headers cover static assets', () => {
  const png = fs.readFileSync(path.join(dist, 'img/og/site.png'));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  const headers = fs.readFileSync(path.join(dist, '_headers'), 'utf8');
  assert.match(headers, /\/styles\.css/);
  assert.match(headers, /\/img\/\*/);
  assert.match(headers, /Cache-Control: public, max-age=86400/);
});

test('null ASP slots keep official URLs on comparison tables', () => {
  const html = fs.readFileSync(path.join(dist, 'attendance/index.html'), 'utf8');
  assert.match(html, /href="https:\/\/jobcan\.ne\.jp\/price" rel="noopener noreferrer">公式</);
  assert.doesNotMatch(html, /rel="sponsored noopener noreferrer"/);
  const source = fs.readFileSync(path.join(dist, 'tools/slack/index.html'), 'utf8');
  assert.match(source, /公式料金ページ（確認日: 2026-12-20）/);
  assert.match(source, /https:\/\/slack\.com\/intl\/ja-jp\/pricing/);
});

test('弥生3サービスのページはもしもリンクと impression 計測を出す', () => {
  const cases = [
    {
      file: 'tools/yayoi-kaikei-next/index.html',
      click: 'https://af.moshimo.com/af/c/click?a_id=6008347&amp;p_id=914&amp;pc_id=1138&amp;pl_id=14185',
      impression: 'https://i.moshimo.com/af/i/impression?a_id=6008347&amp;p_id=914&amp;pc_id=1138&amp;pl_id=14185',
    },
    {
      file: 'tools/yayoi-aoiro/index.html',
      click: 'https://af.moshimo.com/af/c/click?a_id=6008347&amp;p_id=914&amp;pc_id=1138&amp;pl_id=12106',
      impression: 'https://i.moshimo.com/af/i/impression?a_id=6008347&amp;p_id=914&amp;pc_id=1138&amp;pl_id=12106',
    },
    {
      file: 'tools/misoca/index.html',
      click: 'https://af.moshimo.com/af/c/click?a_id=6008347&amp;p_id=914&amp;pc_id=1138&amp;pl_id=18404',
      impression: 'https://i.moshimo.com/af/i/impression?a_id=6008347&amp;p_id=914&amp;pc_id=1138&amp;pl_id=18404',
    },
  ];
  for (const c of cases) {
    const html = fs.readFileSync(path.join(dist, c.file), 'utf8');
    assert.equal(html.includes(`href="${c.click}"`), true, c.file);
    assert.match(html, /rel="sponsored noopener noreferrer"/, c.file);
    assert.match(html, /referrerpolicy="no-referrer-when-downgrade"/, c.file);
    assert.equal(
      html.includes(`<img src="${c.impression}" width="1" height="1" style="border:none;" loading="lazy" alt="">`),
      true,
      c.file,
    );
    assert.match(html, /公式サイトを見る（PR・広告）/, c.file);
    assert.match(html, /公式料金ページ（確認日: 2026-12-20）/, c.file);
  }

  const accounting = fs.readFileSync(path.join(dist, 'accounting/index.html'), 'utf8');
  assert.equal(accounting.includes(cases[0].click), true);
  assert.equal(accounting.includes(cases[1].click), true);
  const invoice = fs.readFileSync(path.join(dist, 'invoice-expense/index.html'), 'utf8');
  assert.equal(invoice.includes(cases[2].click), true);

  const published = JSON.parse(fs.readFileSync(path.join(dist, 'affiliate-links.json'), 'utf8'));
  assert.equal(published.links['yayoi-kaikei-next'].url, cases[0].click.replaceAll('&amp;', '&'));
  assert.equal(published.links['smaregi-timecard'], null);
});
