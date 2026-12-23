import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.join(import.meta.dirname, '..');
const dist = path.join(root, 'dist');

test('ui tests rebuild dist first', () => {
  const r = spawnSync(process.execPath, ['build.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});

function read(file) {
  return fs.readFileSync(path.join(dist, file), 'utf8');
}

test('トップはセグメントトグル・人数クイック選択・試算結果ヘッダーを持つ', () => {
  const html = read('index.html');
  assert.match(html, /name="audience"[^>]*value="corporate"/);
  assert.match(html, /name="audience"[^>]*value="sole_proprietor"/);
  assert.match(html, /name="cycle"[^>]*value="annual"/);
  assert.match(html, /name="cycle"[^>]*value="monthly"/);
  assert.match(html, /id="headcount-range"/);
  assert.match(html, /data-headcount="1"/);
  assert.match(html, /data-headcount="5"/);
  assert.match(html, /data-headcount="10"/);
  assert.match(html, /data-headcount="30"/);
  assert.match(html, /data-headcount="50"/);
  assert.match(html, /必須機能で絞り込み/);
  assert.match(html, /data-jobcan-panel/);
  assert.match(html, /data-result-meta/);
  assert.match(html, /data-copy-estimate/);
  assert.match(html, /試算結果をコピー/);
  assert.match(html, /STEP 1：利用人数をスライド/);
  assert.match(html, /STEP 2：見積もりたい業務分野をタップ/);
  assert.match(html, /STEP 3：/);
  assert.match(html, /simulator\.js/);
  assert.doesNotMatch(html, /<select id="audience"/);
  assert.doesNotMatch(html, /border-left: 8px/);
});

test('トップHTMLとシミュレーターJSに合計選択UIが残っていない', () => {
  const html = read('index.html');
  const js = read('simulator.js');
  const css = read('styles.css');
  for (const src of [html, js, css]) {
    assert.doesNotMatch(src, /このプランを合計に入れる/);
    assert.doesNotMatch(src, /プラン未選択/);
    assert.doesNotMatch(src, /data-sticky-total/);
    assert.doesNotMatch(src, /data-sticky-amount/);
    assert.doesNotMatch(src, /has-sticky-total/);
    assert.doesNotMatch(src, /合計は選んだプランだけを足します/);
    assert.doesNotMatch(src, /各分野からプランを選ぶと、月額合計を表示します/);
  }
  assert.doesNotMatch(html, /data-total-empty/);
  assert.doesNotMatch(html, /id="sim-total"/);
  assert.doesNotMatch(js, /pick-plan/);
  assert.doesNotMatch(js, /combineResults/);
});

test('比較ページは表と縦積みカードの両方を出し、公式出典を残す', () => {
  const html = read('accounting/index.html');
  assert.match(html, /class="table-wrap"/);
  assert.match(html, /class="compare-cards"/);
  assert.match(html, /class="compare-card"/);
  assert.match(html, /class="compare-service/);
  assert.match(html, /公式料金ページ（確認日: 2026-12-20）|確認日: 2026-12-20/);
  assert.match(html, /公式サイトを見る(?:<span class="cta-pr">)?（PR・広告）|公式サイト(?:<span class="cta-pr">)?（PR）/);
  assert.match(html, /マネーフォワード クラウド（法人・共通プラン）の公式サイト/);
  assert.match(html, /freee会計（法人）の申込ページ/);
});

test('スタイルは案Dのスカイブルー×コーラル配色と桁揃えを使う', () => {
  const css = read('styles.css');
  assert.match(css, /#f0f9ff/i);
  assert.match(css, /#0284c7/i);
  assert.match(css, /#0369a1/i);
  assert.match(css, /#f97316/i);
  assert.match(css, /#e0f2fe/i);
  assert.match(css, /#0f172a/i);
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /@media \(max-width: 768px\)/);
  assert.match(css, /@media \(max-width: 960px\)/);
  assert.match(css, /\.compare-cards \{ display: grid;/);
  assert.match(css, /\.offer-badge--campaign/);
  assert.match(css, /\.source-item/);
  assert.match(css, /\.quote-grid/);
  assert.match(css, /text-align:\s*center/);
  assert.doesNotMatch(css, /border-left:\s*8px/);
  assert.doesNotMatch(css, /#0d9488/i);
});

test('シミュレーターJSは条件ヘッダー・コピー・人数同期を扱う', () => {
  const js = read('simulator.js');
  assert.match(js, /data-result-meta|result-meta/);
  assert.match(js, /の即見積もり結果/);
  assert.match(js, /試算結果をコピー|data-copy-estimate/);
  assert.match(js, /コピーしました/);
  assert.match(js, /headcount-range/);
  assert.match(js, /referrerpolicy="no-referrer-when-downgrade"/);
  assert.match(js, /公式サイトを見る（PR・広告）/);
  assert.match(js, /申込ページを見る（PR・広告）/);
  assert.match(js, /公式サイトを見る/);
  assert.match(js, /offerBadgesHtml/);
  assert.match(js, /sim-service/);
  assert.match(js, /の公式サイトを見る（PR・広告）/);
  assert.match(js, /の申込ページを見る（PR・広告）/);
  assert.match(js, /impressionUrl/);
  assert.match(js, /sponsored noopener noreferrer/);
  assert.match(js, /noopener noreferrer nofollow sponsored/);
  assert.match(js, /border="0"/);
  assert.match(js, /株式会社Wizの申込導線/);
  assert.match(js, /spreadPrCards/);
  assert.match(js, /data-cat-min/);
  assert.match(js, /プラン内訳・前提・出典/);
});

test('全生成ページのフッター著作権はサイト名のみで中央寄せ指定がある', () => {
  const pages = [
    'index.html',
    'accounting/index.html',
    'invoice-expense/index.html',
    'attendance/index.html',
    'chat-groupware/index.html',
    'about/index.html',
    'privacy/index.html',
    'tools/index.html',
    'tools/slack/index.html',
    'sitemap/index.html',
    '404.html',
  ];
  for (const file of pages) {
    const html = read(file);
    assert.match(html, /<p class="copy">&copy; 2026 業務ツール見積もり帳<\/p>/, file);
    const copy = html.match(/<p class="copy">[\s\S]*?<\/p>/);
    assert.ok(copy, file);
    assert.doesNotMatch(copy[0], /Nexeed Lab|大島/, file);
    assert.match(html, /3ステップ即見積もり/, file);
    assert.match(html, /全24ツール/, file);
    assert.match(html, /公式料金 2026-12-20確認/, file);
  }
  const css = read('styles.css');
  assert.match(css, /\.copy \{[\s\S]*text-align:\s*center/);
});

test('トップは案Dの3ステップUIで、モックの仮文言を使わない', () => {
  const html = read('index.html');
  assert.match(html, /class="page-home"/);
  assert.match(html, /class="hero-band"/);
  assert.match(html, /class="step1-card/);
  assert.match(html, /class="cat-taps"/);
  assert.match(html, /data-cat-min="accounting"/);
  assert.match(html, /data-cat-min="invoice_expense"/);
  assert.match(html, /data-cat-min="attendance"/);
  assert.match(html, /data-cat-min="chat_groupware"/);
  assert.match(html, /年払い（お得）/);
  assert.match(html, /PR・広告を含む場合があります/);
  assert.match(html, /class="legal-fold"/);
  assert.doesNotMatch(html, /30日間無料で試す|14日間無料で試す|あなたに最安|業界最安|絶対おすすめ/);
  assert.doesNotMatch(html, /LINEと同じ操作感|独自ドメインGmail/);
});
