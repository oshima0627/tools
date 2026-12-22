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
  assert.match(html, /公式料金に基づく各ツールの月額・年額（税込）がすぐに更新されます/);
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
  assert.match(html, /class="compare-service"/);
  assert.match(html, /公式料金ページ（確認日: 2026-12-20）|確認日: 2026-12-20/);
  assert.match(html, /公式サイトを見る(?:<span class="cta-pr">)?（PR・広告）|公式サイト(?:<span class="cta-pr">)?（PR）/);
  assert.match(html, /マネーフォワード クラウド（法人・共通プラン）の公式サイト/);
  assert.match(html, /freee会計（法人）の申込ページ/);
});

test('スタイルは指定のミニマル配色と桁揃えを使う', () => {
  const css = read('styles.css');
  assert.match(css, /#fafafa/i);
  assert.match(css, /#0d9488/i);
  assert.match(css, /#0f766e/i);
  assert.match(css, /#18181b/i);
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /@media \(max-width: 768px\)/);
  assert.match(css, /@media \(max-width: 960px\)/);
  assert.match(css, /\.compare-cards \{ display: grid;/);
  assert.match(css, /\.offer-badge--campaign/);
  assert.match(css, /\.source-item/);
  assert.doesNotMatch(css, /border-left:\s*8px/);
});

test('シミュレーターJSは条件ヘッダー・コピー・人数同期を扱う', () => {
  const js = read('simulator.js');
  assert.match(js, /data-result-meta|result-meta/);
  assert.match(js, /の試算結果/);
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
});
