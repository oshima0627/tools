import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { officialHref } from '../lib/engine.mjs';
import {
  analyticsBeaconHtml,
  analyticsPrivacyIssue,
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

test('現行の24スロットはすべて null で検証を通る', () => {
  assert.equal(Object.keys(affiliate.links).length, 24);
  assert.ok(Object.values(affiliate.links).every((v) => v === null));
  validateAffiliateLinks(affiliate, pricing);
});

test('null スロットでは公式料金URLを使う', () => {
  const link = officialHref(plan, affiliate);
  assert.equal(link.href, plan.pricingUrl);
  assert.equal(link.sponsored, false);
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
  assert.match(html, /公式サイトを見る（PR・広告）/);
  assert.match(html, /rel="sponsored noopener noreferrer"/);
  assert.match(html, new RegExp(dummyUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(html, /公式料金ページ（確認日: 2026-12-20）/);
  assert.match(html, new RegExp(`href="${plan.pricingUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
  assert.doesNotMatch(html, new RegExp(`href="${dummyUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>${plan.pricingUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
});

test('比較表セルは ASP 設定時に sponsored と広告表記を付ける', () => {
  const dummy = cloneAffiliate();
  dummy.links.slack = dummyUrl;
  const html = tableSourceCellHtml(plan, dummy, esc);
  assert.match(html, /公式サイト（PR）/);
  assert.match(html, /広告/);
  assert.match(html, /rel="sponsored noopener noreferrer"/);
  assert.match(html, /公式料金/);
  const plain = tableSourceCellHtml(plan, affiliate, esc);
  assert.match(plain, />公式</);
  assert.doesNotMatch(plain, /sponsored/);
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
