/**
 * ASPリンクの検証と、表示用リンクの組み立て。
 * スロットが null のあいだは公式料金URLを使う。報酬単価は扱わない。
 */

import { officialHref } from './engine.mjs';

export const EXPECTED_SLOT_COUNT = 24;

const PLACEHOLDER_RE =
  /example\.(com|org|net)|localhost|127\.0\.0\.1|placeholder|TODO|FIXME|YOUR[_-]?URL|REPLACE[_-]?ME|未確定|dummy-url|xxx\.xxx|changeme/i;

export function isIsoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function validateAffiliateUrl(url, label) {
  if (typeof url !== 'string' || !url.trim()) {
    throw new Error(`${label}: ASP URL が空です`);
  }
  const href = url.trim();
  if (href !== url) {
    throw new Error(`${label}: ASP URL の前後に空白があります`);
  }
  if (!/^https:\/\//.test(href)) {
    throw new Error(`${label}: ASP URL は https:// で始まる必要があります`);
  }
  let parsed;
  try {
    parsed = new URL(href);
  } catch {
    throw new Error(`${label}: ASP URL の形式が不正です`);
  }
  if (parsed.protocol !== 'https:') {
    throw new Error(`${label}: ASP URL は https:// である必要があります`);
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    throw new Error(`${label}: ASP URL のホスト名が不正です`);
  }
  if (PLACEHOLDER_RE.test(href)) {
    throw new Error(`${label}: ASP URL がプレースホルダまたは未確定の値です`);
  }
  return href;
}

function validateSlot(slot, label) {
  if (slot == null) return;
  if (typeof slot === 'string') {
    validateAffiliateUrl(slot, label);
    return;
  }
  if (typeof slot !== 'object' || Array.isArray(slot)) {
    throw new Error(`${label}: スロットは null、https URL、または { url, asp, verifiedAt または checkedAt } である必要があります`);
  }
  validateAffiliateUrl(slot.url, `${label}.url`);
  if (typeof slot.asp !== 'string' || !slot.asp.trim()) {
    throw new Error(`${label}: ASP名（asp）がありません`);
  }
  if (PLACEHOLDER_RE.test(slot.asp)) {
    throw new Error(`${label}: ASP名がプレースホルダです`);
  }
  const verifiedAt = slot.verifiedAt ?? slot.checkedAt;
  if (!isIsoDate(verifiedAt)) {
    throw new Error(`${label}: 確認日（verifiedAt または checkedAt）が YYYY-MM-DD ではありません`);
  }
  if (slot.verifiedAt != null && !isIsoDate(slot.verifiedAt)) {
    throw new Error(`${label}: 確認日（verifiedAt）が YYYY-MM-DD ではありません`);
  }
  if (slot.checkedAt != null && !isIsoDate(slot.checkedAt)) {
    throw new Error(`${label}: 確認日（checkedAt）が YYYY-MM-DD ではありません`);
  }
  if (Object.prototype.hasOwnProperty.call(slot, 'impressionUrl') && slot.impressionUrl != null && slot.impressionUrl !== '') {
    validateAffiliateUrl(slot.impressionUrl, `${label}.impressionUrl`);
  } else if (slot.impressionUrl === '') {
    throw new Error(`${label}: impressionUrl が空です`);
  }
}

export function impressionPixelHtml(impressionUrl, esc) {
  if (!impressionUrl) return '';
  return `<img src="${esc(impressionUrl)}" width="1" height="1" style="border:none;" loading="lazy" alt="">`;
}

export function sponsoredAnchorHtml(href, label, esc) {
  return `<a class="btn btn-cta" href="${esc(href)}" rel="sponsored noopener noreferrer" referrerpolicy="no-referrer-when-downgrade">${label}</a>`;
}

export function expectedServiceIds(pricingData) {
  const fromServices = (pricingData.services || []).map((s) => s.serviceId);
  if (fromServices.length) return fromServices;
  return [...new Set((pricingData.plans || []).map((p) => p.serviceId))];
}

export function validateAffiliateLinks(affiliate, pricingData) {
  if (!affiliate || typeof affiliate !== 'object' || !affiliate.links || typeof affiliate.links !== 'object') {
    throw new Error('affiliate-links.json に links がありません');
  }
  const expected = expectedServiceIds(pricingData);
  if (expected.length !== EXPECTED_SLOT_COUNT) {
    throw new Error(`料金データのサービス数が ${EXPECTED_SLOT_COUNT} ではありません: ${expected.length}`);
  }
  const keys = Object.keys(affiliate.links);
  if (keys.length !== EXPECTED_SLOT_COUNT) {
    throw new Error(`affiliate-links.json のスロット数が ${EXPECTED_SLOT_COUNT} ではありません: ${keys.length}`);
  }
  for (const id of expected) {
    if (!Object.prototype.hasOwnProperty.call(affiliate.links, id)) {
      throw new Error(`affiliate-links.json にスロットがありません: ${id}`);
    }
    validateSlot(affiliate.links[id], id);
  }
  for (const id of keys) {
    if (!expected.includes(id)) {
      throw new Error(`affiliate-links.json に未知のスロットがあります: ${id}`);
    }
  }
}

export function sourceBlockHtml(plan, affiliate, esc, staleHtml = '') {
  const link = officialHref(plan, affiliate);
  const official = `<p class="source-box">公式料金ページ（確認日: ${esc(plan.checkedAt)}）: <a href="${esc(plan.pricingUrl)}" rel="noopener noreferrer">${esc(plan.pricingUrl)}</a></p>`;
  if (!link.sponsored) {
    return `${staleHtml}${official}`;
  }
  return `${staleHtml}<p class="affiliate-cta">${sponsoredAnchorHtml(link.href, '公式サイトを見る（PR・広告）', esc)}${impressionPixelHtml(link.impressionUrl, esc)}</p>${official}`;
}

export function tableSourceCellHtml(plan, affiliate, esc) {
  const link = officialHref(plan, affiliate);
  const checked = `<span class="note">確認日<br>${esc(plan.checkedAt)}</span>`;
  if (!link.sponsored) {
    return `<a class="btn btn-ghost" href="${esc(plan.pricingUrl)}" rel="noopener noreferrer">公式</a><br>${checked}`;
  }
  return `<span class="source-ad">${sponsoredAnchorHtml(link.href, '公式サイト（PR）', esc)} <span class="muted">広告</span></span>${impressionPixelHtml(link.impressionUrl, esc)}<br><a href="${esc(plan.pricingUrl)}" rel="noopener noreferrer">公式料金</a><br>${checked}`;
}

export function analyticsToken(site) {
  if (!site || site.webAnalyticsToken == null) return '';
  return String(site.webAnalyticsToken).trim();
}

export function analyticsBeaconHtml(site, esc) {
  const token = analyticsToken(site);
  if (!token) return '';
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(token) || PLACEHOLDER_RE.test(token)) {
    throw new Error('webAnalyticsToken の形式が不正です');
  }
  return `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${esc(token)}"}'></script>`;
}

export function privacyClaimsAnalytics(privacyText) {
  return /Cloudflare Web Analytics を利用|アクセス解析を(利用|実施|行って)います/.test(privacyText);
}

export function privacyMentionsAnalytics(privacyText) {
  return /Cloudflare Web Analytics/.test(privacyText) && /計測|アクセス解析/.test(privacyText);
}

export function analyticsPrivacyIssue(site, privacyText) {
  const token = analyticsToken(site);
  if (token && !privacyMentionsAnalytics(privacyText)) {
    return 'webAnalyticsToken が設定されているのに、プライバシーポリシーに計測の記載がありません';
  }
  if (!token && privacyClaimsAnalytics(privacyText)) {
    return 'プライバシーポリシーがアクセス解析の利用を記載しているのに、webAnalyticsToken が空です';
  }
  return null;
}
