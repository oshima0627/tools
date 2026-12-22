import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { officialHref } from '../lib/engine.mjs';
import {
  analyticsBeaconHtml,
  analyticsPrivacyIssue,
  impressionPixelHtml,
  sourceBlockHtml,
  tableSourceCellHtml,
  validateAffiliateLinks,
  validateAffiliateUrl,
} from '../lib/affiliate.mjs';

const root = path.join(import.meta.dirname, '..');
const pricing = JSON.parse(fs.readFileSync(path.join(root, 'data/pricing-data.json'), 'utf8'));
const affiliate = JSON.parse(fs.readFileSync(path.join(root, 'data/affiliate-links.json'), 'utf8'));
const plan = pricing.plans.find((p) => p.serviceId === 'slack');
const dummyUrl = 'https://px.a8.net/svt/ejp?a8mat=3TESTSLOT01';
const dummyImpression = 'https://px.a8.net/svt/impression?a8mat=3TESTSLOT01';
const YAYOI_LINKS = {
  'yayoi-kaikei-next': {
    url: 'https://af.moshimo.com/af/c/click?a_id=6008347&p_id=914&pc_id=1138&pl_id=14185',
    impressionUrl: 'https://i.moshimo.com/af/i/impression?a_id=6008347&p_id=914&pc_id=1138&pl_id=14185',
    asp: 'moshimo',
    verifiedAt: '2026-12-21',
  },
  'yayoi-aoiro': {
    url: 'https://af.moshimo.com/af/c/click?a_id=6008347&p_id=914&pc_id=1138&pl_id=12106',
    impressionUrl: 'https://i.moshimo.com/af/i/impression?a_id=6008347&p_id=914&pc_id=1138&pl_id=12106',
    asp: 'moshimo',
    verifiedAt: '2026-12-21',
  },
  misoca: {
    url: 'https://af.moshimo.com/af/c/click?a_id=6008347&p_id=914&pc_id=1138&pl_id=18404',
    impressionUrl: 'https://i.moshimo.com/af/i/impression?a_id=6008347&p_id=914&pc_id=1138&pl_id=18404',
    asp: 'moshimo',
    verifiedAt: '2026-12-21',
  },
};

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function cloneAffiliate() {
  return JSON.parse(JSON.stringify(affiliate));
}

test('弥生3サービスはもしも、会計4サービスはA8、残り17スロットは null で検証を通る', () => {
  assert.equal(Object.keys(affiliate.links).length, 24);
  for (const [id, expected] of Object.entries(YAYOI_LINKS)) {
    assert.deepEqual(affiliate.links[id], expected, id);
  }
  const filled = Object.entries(affiliate.links).filter(([, v]) => v !== null);
  assert.equal(filled.length, 7);
  const empty = Object.entries(affiliate.links).filter(([, v]) => v === null);
  assert.equal(empty.length, 17);
  validateAffiliateLinks(affiliate, pricing);
});

test('null スロットでは公式料金URLを使う', () => {
  const link = officialHref(plan, affiliate);
  assert.equal(link.href, plan.pricingUrl);
  assert.equal(link.sponsored, false);
  assert.equal(link.impressionUrl, null);
});

test('弥生3サービスはもしもURLと impressionUrl を返す', () => {
  for (const [serviceId, expected] of Object.entries(YAYOI_LINKS)) {
    const yayoiPlan = pricing.plans.find((p) => p.serviceId === serviceId);
    const link = officialHref(yayoiPlan, affiliate);
    assert.equal(link.href, expected.url, serviceId);
    assert.equal(link.sponsored, true, serviceId);
    assert.equal(link.impressionUrl, expected.impressionUrl, serviceId);
  }
});

test('ダミーASP URL（文字列）では sponsored リンクになる', () => {
  const dummy = cloneAffiliate();
  dummy.links.slack = dummyUrl;
  validateAffiliateLinks(dummy, pricing);
  const link = officialHref(plan, dummy);
  assert.equal(link.href, dummyUrl);
  assert.equal(link.sponsored, true);
});

test('ダミーASP URL（メタ情報つき）でも sponsored リンクになる', () => {
  const dummy = cloneAffiliate();
  dummy.links.slack = { url: dummyUrl, asp: 'A8.net', checkedAt: '2026-12-20' };
  validateAffiliateLinks(dummy, pricing);
  const link = officialHref(plan, dummy);
  assert.equal(link.href, dummyUrl);
  assert.equal(link.sponsored, true);
});

test('ASP設定時はCTAと公式出典を分け、表示文言が公式URLのままにならない', () => {
  const dummy = cloneAffiliate();
  dummy.links.slack = dummyUrl;
  const html = sourceBlockHtml(plan, dummy, esc);
  assert.match(html, /公式サイトを見る(?:<span class="cta-pr">)?（PR・広告）/);
  assert.match(html, /rel="noopener noreferrer nofollow sponsored"/);
  assert.match(html, /referrerpolicy="no-referrer-when-downgrade"/);
  assert.match(html, new RegExp(dummyUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(html, /<img /);
  assert.match(html, /公式料金ページ（確認日: 2026-12-20）/);
  assert.match(html, new RegExp(`href="${plan.pricingUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
  assert.doesNotMatch(html, new RegExp(`href="${dummyUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>${plan.pricingUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
});

test('比較表セルは ASP 設定時に sponsored と広告表記を付ける', () => {
  const dummy = cloneAffiliate();
  dummy.links.slack = dummyUrl;
  const html = tableSourceCellHtml(plan, dummy, esc);
  assert.match(html, /公式サイト(?:<span class="cta-pr">)?（PR）/);
  assert.match(html, /class="source-ad"/);
  assert.match(html, /広告/);
  assert.match(html, /rel="noopener noreferrer nofollow sponsored"/);
  assert.match(html, /referrerpolicy="no-referrer-when-downgrade"/);
  assert.match(html, /公式料金/);
  const plain = tableSourceCellHtml(plan, affiliate, esc);
  assert.match(plain, />Slackの公式</);
  assert.doesNotMatch(plain, /sponsored/);
});

test('impressionUrl があるときは 1×1 計測 img を併設する', () => {
  const dummy = cloneAffiliate();
  dummy.links.slack = {
    url: dummyUrl,
    impressionUrl: dummyImpression,
    asp: 'A8.net',
    verifiedAt: '2026-12-21',
  };
  validateAffiliateLinks(dummy, pricing);
  const source = sourceBlockHtml(plan, dummy, esc);
  const cell = tableSourceCellHtml(plan, dummy, esc);
  const pixel = impressionPixelHtml(dummyImpression, esc, dummy.links.slack);
  assert.equal(pixel, `<img src="${dummyImpression}" width="1" height="1" border="0" alt="">`);
  assert.match(source, /referrerpolicy="no-referrer-when-downgrade"/);
  assert.equal(source.includes(pixel), true);
  assert.equal(cell.includes(pixel), true);
});

test('弥生サービスの出典と比較表にもしも計測属性が付く', () => {
  const yayoiPlan = pricing.plans.find((p) => p.serviceId === 'yayoi-kaikei-next');
  const source = sourceBlockHtml(yayoiPlan, affiliate, esc);
  const cell = tableSourceCellHtml(yayoiPlan, affiliate, esc);
  const escapedClick = YAYOI_LINKS['yayoi-kaikei-next'].url.replaceAll('&', '&amp;');
  const escapedImp = YAYOI_LINKS['yayoi-kaikei-next'].impressionUrl.replaceAll('&', '&amp;');
  for (const html of [source, cell]) {
    assert.match(html, /rel="sponsored noopener noreferrer"/);
    assert.match(html, /referrerpolicy="no-referrer-when-downgrade"/);
    assert.equal(html.includes(`href="${escapedClick}"`), true);
    assert.equal(
      html.includes(
        `<img src="${escapedImp}" width="1" height="1" style="border:none;" loading="lazy" alt="">`,
      ),
      true,
    );
  }
});

test('不正なASP URLとプレースホルダは拒否する', () => {
  assert.throws(() => validateAffiliateUrl('http://px.a8.net/x', 'slack'), /https/);
  assert.throws(() => validateAffiliateUrl('https://example.com/aff', 'slack'), /プレースホルダ/);
  assert.throws(() => validateAffiliateUrl('https://placeholder.invalid/x', 'slack'), /プレースホルダ/);
  const bad = cloneAffiliate();
  bad.links.slack = 'not-a-url';
  assert.throws(() => validateAffiliateLinks(bad, pricing), /https/);
  const missingMeta = cloneAffiliate();
  missingMeta.links.slack = { url: dummyUrl };
  assert.throws(() => validateAffiliateLinks(missingMeta, pricing), /ASP名/);
});

test('impressionUrl は任意で、設定時は https とプレースホルダ禁止', () => {
  const ok = cloneAffiliate();
  ok.links.slack = { url: dummyUrl, asp: 'A8.net', checkedAt: '2026-12-20' };
  validateAffiliateLinks(ok, pricing);

  const withImp = cloneAffiliate();
  withImp.links.slack = {
    url: dummyUrl,
    impressionUrl: dummyImpression,
    asp: 'A8.net',
    verifiedAt: '2026-12-21',
  };
  validateAffiliateLinks(withImp, pricing);

  const httpImp = cloneAffiliate();
  httpImp.links.slack = {
    url: dummyUrl,
    impressionUrl: 'http://i.moshimo.com/af/i/impression?a_id=1',
    asp: 'moshimo',
    verifiedAt: '2026-12-21',
  };
  assert.throws(() => validateAffiliateLinks(httpImp, pricing), /https/);

  const placeholderImp = cloneAffiliate();
  placeholderImp.links.slack = {
    url: dummyUrl,
    impressionUrl: 'https://example.com/impression',
    asp: 'moshimo',
    verifiedAt: '2026-12-21',
  };
  assert.throws(() => validateAffiliateLinks(placeholderImp, pricing), /プレースホルダ/);
});

test('トークン未設定ではビーコンを出さず、プライバシーとの不整合を検知する', () => {
  const site = JSON.parse(fs.readFileSync(path.join(root, 'content/site.json'), 'utf8'));
  const privacy = fs.readFileSync(path.join(root, 'content/pages/privacy.md'), 'utf8');
  assert.equal(site.webAnalyticsToken, '');
  assert.equal(analyticsBeaconHtml(site, esc), '');
  assert.equal(analyticsPrivacyIssue(site, privacy), null);

  const enabled = { ...site, webAnalyticsToken: 'abcd1234token' };
  assert.match(analyticsBeaconHtml(enabled, esc), /static\.cloudflareinsights\.com\/beacon\.min\.js/);
  assert.match(analyticsPrivacyIssue(enabled, privacy), /プライバシーポリシー/);

  const claimed = `${privacy}\n当サイトは Cloudflare Web Analytics を利用しています。アクセス解析を行っています。\n`;
  assert.match(analyticsPrivacyIssue(site, claimed), /webAnalyticsToken が空/);
  assert.equal(
    analyticsPrivacyIssue(enabled, '当サイトは Cloudflare Web Analytics を利用しています。アクセス解析により閲覧状況を計測します。'),
    null,
  );
});
