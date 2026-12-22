import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { officialHref } from '../lib/engine.mjs';
import {
  A8_REGISTERED_LINKS,
  A8_REL,
  FREEE_WIZ_NOTE,
  impressionPixelHtml,
  sourceBlockHtml,
  tableSourceCellHtml,
  validateAffiliateLinks,
} from '../lib/affiliate.mjs';

const root = path.join(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const pricing = JSON.parse(fs.readFileSync(path.join(root, 'data/pricing-data.json'), 'utf8'));
const affiliate = JSON.parse(fs.readFileSync(path.join(root, 'data/affiliate-links.json'), 'utf8'));

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

test('a8 tests rebuild dist first', () => {
  const r = spawnSync(process.execPath, ['build.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});

test('A8.net の4サービスは登録URLと impressionUrl を改変せず返す', () => {
  validateAffiliateLinks(affiliate, pricing);
  for (const [serviceId, expected] of Object.entries(A8_REGISTERED_LINKS)) {
    assert.deepEqual(affiliate.links[serviceId], expected, serviceId);
    const plan = pricing.plans.find((p) => p.serviceId === serviceId);
    const link = officialHref(plan, affiliate);
    assert.equal(link.href, expected.url, serviceId);
    assert.equal(link.impressionUrl, expected.impressionUrl, serviceId);
    assert.equal(link.asp, 'a8', serviceId);
    assert.equal(link.sponsored, true, serviceId);
    assert.equal(link.href.includes(' '), false, serviceId);
    assert.equal(expected.url.includes('%2B'), false, serviceId);
  }
});

test('A8.net の出典と比較表は指定 rel と 1×1 計測タグを付ける', () => {
  for (const [serviceId, expected] of Object.entries(A8_REGISTERED_LINKS)) {
    const plan = pricing.plans.find((p) => p.serviceId === serviceId);
    const source = sourceBlockHtml(plan, affiliate, esc);
    const cell = tableSourceCellHtml(plan, affiliate, esc);
    const pixel = impressionPixelHtml(expected.impressionUrl, esc, { asp: 'a8', ...expected, href: expected.url });
    assert.equal(pixel, `<img src="${expected.impressionUrl}" width="1" height="1" border="0" alt="">`);
    for (const html of [source, cell]) {
      assert.match(html, new RegExp(`rel="${A8_REL}"`), serviceId);
      assert.match(html, /referrerpolicy="no-referrer-when-downgrade"/, serviceId);
      assert.equal(html.includes(`href="${expected.url}"`), true, serviceId);
      assert.equal(html.includes(pixel), true, serviceId);
      assert.doesNotMatch(html, /rel="sponsored noopener noreferrer"/, serviceId);
    }
  }
});

test('freee会計のA8リンクは株式会社Wizの申込導線だと分かるCTAと注記にする', () => {
  for (const serviceId of ['freee-accounting-corp', 'freee-accounting-ind']) {
    const plan = pricing.plans.find((p) => p.serviceId === serviceId);
    const source = sourceBlockHtml(plan, affiliate, esc);
    const cell = tableSourceCellHtml(plan, affiliate, esc);
    assert.match(source, /申込ページを見る(?:<span class="cta-pr">)?（PR・広告）/, serviceId);
    assert.match(source, new RegExp(FREEE_WIZ_NOTE), serviceId);
    assert.doesNotMatch(source, /公式サイトを見る(?:<span class="cta-pr">)?（PR・広告）/, serviceId);
    assert.match(cell, /申込ページ(?:<span class="cta-pr">)?（PR）/, serviceId);
    assert.match(cell, /株式会社Wiz経由の申込導線/, serviceId);
    assert.doesNotMatch(source, /キャンペーン|割引|補助金|無料体験/, serviceId);
  }
});

test('マネーフォワードのA8リンクは公式サイトCTAのままにする', () => {
  for (const serviceId of ['mf-cloud-corp', 'mf-cloud-ind']) {
    const plan = pricing.plans.find((p) => p.serviceId === serviceId);
    const source = sourceBlockHtml(plan, affiliate, esc);
    assert.match(source, /公式サイトを見る(?:<span class="cta-pr">)?（PR・広告）/, serviceId);
    assert.doesNotMatch(source, /株式会社Wiz/, serviceId);
  }
});

test('A8.net の URL を1文字でも変えると検証が失敗する', () => {
  const tampered = JSON.parse(JSON.stringify(affiliate));
  tampered.links['mf-cloud-corp'] = {
    ...tampered.links['mf-cloud-corp'],
    url: 'https://px.a8.net/svt/ejp?a8mat=4BIWSN+D2CHGA+4JGQ+5YJRN',
    impressionUrl: 'https://www12.a8.net/0.gif?a8mat=4BIWSN+D2CHGA+4JGQ+5YJRN',
  };
  assert.throws(() => validateAffiliateLinks(tampered, pricing), /登録値と一致しません/);
});

test('生成HTMLの会計ページはファーストビュー付近にPR表記がある', () => {
  for (const file of [
    'index.html',
    'accounting/index.html',
    'tools/mf-cloud-corp/index.html',
    'tools/mf-cloud-ind/index.html',
    'tools/freee-accounting-corp/index.html',
    'tools/freee-accounting-ind/index.html',
  ]) {
    const html = fs.readFileSync(path.join(dist, file), 'utf8');
    const main = html.slice(html.indexOf('<main'), html.indexOf('id="simulator"') > 0 ? html.indexOf('id="simulator"') : html.indexOf('</h1>') + 200);
    assert.match(html, /PR・広告を含む場合があります/, file);
    assert.match(main, /PR・広告/, file);
  }
});

test('弥生のもしもリンクと計測タグは A8 追加後も維持する', () => {
  const html = fs.readFileSync(path.join(dist, 'tools/yayoi-kaikei-next/index.html'), 'utf8');
  assert.equal(
    html.includes('https://af.moshimo.com/af/c/click?a_id=6008347&amp;p_id=914&amp;pc_id=1138&amp;pl_id=14185'),
    true,
  );
  assert.match(html, /rel="sponsored noopener noreferrer"/);
  assert.equal(
    html.includes(
      '<img src="https://i.moshimo.com/af/i/impression?a_id=6008347&amp;p_id=914&amp;pc_id=1138&amp;pl_id=14185" width="1" height="1" style="border:none;" loading="lazy" alt="">',
    ),
    true,
  );
});
