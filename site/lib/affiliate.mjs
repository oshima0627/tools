/**
 * ASPリンクの検証と、表示用リンクの組み立て。
 * スロットが null のあいだは公式料金URLを使う。報酬単価は扱わない。
 */

import { officialHref } from './engine.mjs';

export const EXPECTED_SLOT_COUNT = 24;
export const MOSHIMO_REL = 'sponsored noopener noreferrer';
export const A8_REL = 'noopener noreferrer nofollow sponsored';
export const A8_REFERRER_POLICY = 'no-referrer-when-downgrade';

/** Site ID 002 で取得した A8.net リンク。URL と a8mat は改変しない。 */
export const A8_REGISTERED_LINKS = {
  'mf-cloud-corp': {
    url: 'https://px.a8.net/svt/ejp?a8mat=4BIWSN+D2CHGA+4JGQ+5YJRM',
    impressionUrl: 'https://www12.a8.net/0.gif?a8mat=4BIWSN+D2CHGA+4JGQ+5YJRM',
    asp: 'a8',
    verifiedAt: '2026-12-22',
  },
  'mf-cloud-ind': {
    url: 'https://px.a8.net/svt/ejp?a8mat=4BIWSN+D4Q7VE+4JGQ+BX3J6',
    impressionUrl: 'https://www10.a8.net/0.gif?a8mat=4BIWSN+D4Q7VE+4JGQ+BX3J6',
    asp: 'a8',
    verifiedAt: '2026-12-22',
  },
  'freee-accounting-corp': {
    url: 'https://px.a8.net/svt/ejp?a8mat=4BIWSN+D6IIOQ+3SPO+9FDI8Y',
    impressionUrl: 'https://www11.a8.net/0.gif?a8mat=4BIWSN+D6IIOQ+3SPO+9FDI8Y',
    asp: 'a8',
    verifiedAt: '2026-12-22',
  },
  'freee-accounting-ind': {
    url: 'https://px.a8.net/svt/ejp?a8mat=4BIWSN+D6IIOQ+3SPO+9FDI8Y',
    impressionUrl: 'https://www11.a8.net/0.gif?a8mat=4BIWSN+D6IIOQ+3SPO+9FDI8Y',
    asp: 'a8',
    verifiedAt: '2026-12-22',
  },
};

export const FREEE_WIZ_SERVICE_IDS = new Set(['freee-accounting-corp', 'freee-accounting-ind']);
export const FREEE_WIZ_NOTE =
  'この広告リンクは株式会社Wizの申込導線です。料金・契約条件は公式料金ページで確認してください。';
export const FREEE_WIZ_TABLE_NOTE = '株式会社Wiz経由の申込導線';

const PLACEHOLDER_RE =
  /example\.(com|org|net)|localhost|127\.0\.0\.1|placeholder|TODO|FIXME|YOUR[_-]?URL|REPLACE[_-]?ME|未確定|dummy-url|xxx\.xxx|changeme/i;

const A8_CLICK_RE = /^https:\/\/px\.a8\.net\/svt\/ejp\?a8mat=[A-Za-z0-9+]+$/;
const A8_IMPRESSION_RE = /^https:\/\/www\d+\.a8\.net\/0\.gif\?a8mat=[A-Za-z0-9+]+$/;

export function isA8Asp(asp) {
  const value = String(asp ?? '')
    .trim()
    .toLowerCase();
  return value === 'a8' || value === 'a8.net';
}

export function isA8ClickUrl(href) {
  return typeof href === 'string' && A8_CLICK_RE.test(href);
}

export function isA8ImpressionUrl(href) {
  return typeof href === 'string' && A8_IMPRESSION_RE.test(href);
}

export function isA8Link(link) {
  if (!link) return false;
  return isA8Asp(link.asp) || isA8ClickUrl(link.href) || isA8ImpressionUrl(link.impressionUrl);
}

export function sponsoredRel(link) {
  return isA8Link(link) ? A8_REL : MOSHIMO_REL;
}

export function isFreeeWizOffer(plan, link) {
  return Boolean(plan && FREEE_WIZ_SERVICE_IDS.has(plan.serviceId) && isA8Link(link));
}

export function serviceCtaPrefix(plan) {
  const name = plan && plan.name ? String(plan.name).trim() : '';
  return name ? `${name}の` : '';
}

export function officialSiteLabel(plan) {
  const prefix = serviceCtaPrefix(plan);
  return prefix ? `${prefix}公式サイトを見る` : '公式サイトを見る';
}

export function affiliateCtaCopy(plan, link) {
  const prefix = serviceCtaPrefix(plan);
  if (isFreeeWizOffer(plan, link)) {
    return {
      sourceLabel: `${prefix}申込ページを見る（PR・広告）`,
      tableLabel: `${prefix}申込ページ（PR）`,
      sourceNote: FREEE_WIZ_NOTE,
      tableNote: FREEE_WIZ_TABLE_NOTE,
    };
  }
  return {
    sourceLabel: `${prefix}公式サイトを見る（PR・広告）`,
    tableLabel: `${prefix}公式サイト（PR）`,
    sourceNote: '',
    tableNote: '',
  };
}

function a8matOf(href) {
  try {
    return new URL(href).searchParams.get('a8mat');
  } catch {
    return null;
  }
}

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
  if (String(slot.asp).trim().toLowerCase() === 'a8') {
    if (!isA8ClickUrl(slot.url)) {
      throw new Error(`${label}: A8.net の遷移URL形式が不正です`);
    }
    if (!slot.impressionUrl) {
      throw new Error(`${label}: A8.net は impressionUrl が必要です`);
    }
    if (!isA8ImpressionUrl(slot.impressionUrl)) {
      throw new Error(`${label}: A8.net の impressionUrl 形式が不正です`);
    }
    if (a8matOf(slot.url) !== a8matOf(slot.impressionUrl)) {
      throw new Error(`${label}: A8.net の a8mat が遷移URLと impressionUrl で一致しません`);
    }
  }
}

function assertRegisteredA8Slot(id, slot) {
  const expected = A8_REGISTERED_LINKS[id];
  if (!expected) return;
  if (slot == null) {
    throw new Error(`${id}: A8.net 提携リンクが未登録です`);
  }
  if (typeof slot !== 'object' || Array.isArray(slot)) {
    throw new Error(`${id}: A8.net スロットは登録済みオブジェクトである必要があります`);
  }
  for (const key of ['url', 'impressionUrl', 'asp', 'verifiedAt']) {
    if (slot[key] !== expected[key]) {
      throw new Error(`${id}: A8.net の ${key} が登録値と一致しません`);
    }
  }
}

export function impressionPixelHtml(impressionUrl, esc, link = null) {
  if (!impressionUrl) return '';
  if (isA8Link(link) || isA8ImpressionUrl(impressionUrl)) {
    return `<img src="${esc(impressionUrl)}" width="1" height="1" border="0" alt="">`;
  }
  return `<img src="${esc(impressionUrl)}" width="1" height="1" style="border:none;" loading="lazy" alt="">`;
}

export function ctaLabelHtml(label, esc) {
  const text = String(label || '');
  for (const suffix of ['（PR・広告）', '（PR）']) {
    if (text.endsWith(suffix)) {
      return `<span class="cta-label">${esc(text.slice(0, -suffix.length))}<span class="cta-pr">${esc(suffix)}</span></span>`;
    }
  }
  return `<span class="cta-label">${esc(text)}</span>`;
}

export function sponsoredAnchorHtml(href, label, esc, link = null) {
  const rel = sponsoredRel(link || { href });
  return `<a class="btn btn-cta" href="${esc(href)}" rel="${rel}" referrerpolicy="${A8_REFERRER_POLICY}">${ctaLabelHtml(label, esc)}</a>`;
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
    assertRegisteredA8Slot(id, affiliate.links[id]);
  }
  for (const id of keys) {
    if (!expected.includes(id)) {
      throw new Error(`affiliate-links.json に未知のスロットがあります: ${id}`);
    }
  }
}

function officialSourceBoxHtml(plan, esc, url = plan.pricingUrl) {
  return `<p class="source-box"><strong class="source-service">${esc(plan.name)}</strong><br>公式料金ページ（確認日: ${esc(plan.checkedAt)}）: <a href="${esc(url)}" rel="noopener noreferrer">${esc(url)}</a></p>`;
}

export function sourceBlockHtml(plan, affiliate, esc, staleHtml = '') {
  const link = officialHref(plan, affiliate);
  const official = officialSourceBoxHtml(plan, esc);
  if (!link.sponsored) {
    return `${staleHtml}<article class="source-item"><h3 class="source-item__name">${esc(plan.name)}</h3>${official}</article>`;
  }
  const copy = affiliateCtaCopy(plan, link);
  const note = copy.sourceNote ? `<p class="note affiliate-note">${esc(copy.sourceNote)}</p>` : '';
  return `${staleHtml}<article class="source-item is-pr"><h3 class="source-item__name">${esc(plan.name)} <span class="pr-mark">PR</span></h3><p class="affiliate-cta">${sponsoredAnchorHtml(link.href, copy.sourceLabel, esc, link)}${impressionPixelHtml(link.impressionUrl, esc, link)}</p>${note}${official}</article>`;
}

export function sourceGroupHtml(group, affiliate, esc, staleHtml = '') {
  const plans = group && group.plans ? group.plans : [];
  if (!plans.length) return '';
  const plan = plans[0];
  const link = officialHref(plan, affiliate);
  const seen = new Set();
  const official = plans
    .filter((item) => {
      if (seen.has(item.pricingUrl)) return false;
      seen.add(item.pricingUrl);
      return true;
    })
    .map((item) => officialSourceBoxHtml(item, esc))
    .join('');
  const name = group.name || plan.name;
  if (!link.sponsored) {
    return `${staleHtml}<article class="source-item" data-service-id="${esc(plan.serviceId)}"><h3 class="source-item__name">${esc(name)}</h3>${official}</article>`;
  }
  const copy = affiliateCtaCopy(plan, link);
  const note = copy.sourceNote ? `<p class="note affiliate-note">${esc(copy.sourceNote)}</p>` : '';
  return `${staleHtml}<article class="source-item is-pr" data-service-id="${esc(plan.serviceId)}"><h3 class="source-item__name">${esc(name)} <span class="pr-mark">PR</span></h3><p class="affiliate-cta">${sponsoredAnchorHtml(link.href, copy.sourceLabel, esc, link)}${impressionPixelHtml(link.impressionUrl, esc, link)}</p>${note}${official}</article>`;
}

export function tableSourceCellHtml(plan, affiliate, esc) {
  const link = officialHref(plan, affiliate);
  const checked = `<span class="note">確認日<br>${esc(plan.checkedAt)}</span>`;
  if (!link.sponsored) {
    return `<a class="btn btn-ghost" href="${esc(plan.pricingUrl)}" rel="noopener noreferrer">${esc(plan.name)}の公式</a><br>${checked}`;
  }
  const copy = affiliateCtaCopy(plan, link);
  const note = copy.tableNote ? `<br><span class="note">${esc(copy.tableNote)}</span>` : '';
  return `<span class="source-ad">${sponsoredAnchorHtml(link.href, copy.tableLabel, esc, link)} <span class="muted">広告</span></span>${impressionPixelHtml(link.impressionUrl, esc, link)}${note}<br><a href="${esc(plan.pricingUrl)}" rel="noopener noreferrer">公式料金</a><br>${checked}`;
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
