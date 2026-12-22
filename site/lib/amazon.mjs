/**
 * Amazonアソシエイトの検索リンク組み立て。
 * ASIN や静的価格は扱わない。検索URLに Tracking ID を付ける。
 */

export const AMAZON_TRACKING_ID = 'nexeedtools-22';
export const AMAZON_DISCLOSURE =
  'Amazonのアソシエイトとして、業務ツール見積もり帳は適格販売により収入を得ています。';
export const AMAZON_SECTION_TITLE = '導入・運用の準備に役立つ関連アイテム（PR・Amazon）';
export const AMAZON_BUTTON_LABEL = 'Amazonで探す';
export const AMAZON_REL = 'noopener noreferrer sponsored';

export const AMAZON_CATEGORY_KEYS = ['accounting', 'invoice-expense', 'attendance', 'chat-groupware'];

const ASIN_RE = /\bB0[A-Z0-9]{8}\b|\/dp\/|\/gp\/product\/|\/exec\/obidos\//i;
const PRICE_RE = /[0-9０-９][0-9０-９,，]*\s*円|¥|￥|\$[0-9]/;
const HYPE_RE = /業界最安|絶対おすすめ|最安値|必ず儲か/;

export function amazonSearchUrl(query, trackingId = AMAZON_TRACKING_ID) {
  return `https://www.amazon.co.jp/s?k=${encodeURIComponent(query)}&tag=${trackingId}`;
}

export function categoryKeyForService(site, categoryId) {
  const cat = (site.categories || []).find((c) => c.id === categoryId || c.slug === categoryId);
  return cat ? cat.slug : null;
}

function assertPlainText(value, label) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${label} が空です`);
  }
  if (ASIN_RE.test(value)) {
    throw new Error(`${label} に ASIN または商品詳細URLがあります`);
  }
  if (PRICE_RE.test(value)) {
    throw new Error(`${label} に価格があります`);
  }
  if (HYPE_RE.test(value)) {
    throw new Error(`${label} に誇大表現があります`);
  }
}

export function validateAmazonAssociates(data, site) {
  if (!data || typeof data !== 'object') {
    throw new Error('amazon-associates.json がありません');
  }
  if (data.trackingId !== AMAZON_TRACKING_ID) {
    throw new Error(`trackingId が ${AMAZON_TRACKING_ID} ではありません`);
  }
  if (data.disclosure !== AMAZON_DISCLOSURE) {
    throw new Error('Amazonアソシエイトの必須開示文が一致しません');
  }
  if (data.sectionTitle !== AMAZON_SECTION_TITLE) {
    throw new Error('Amazonセクションの見出しが一致しません');
  }
  if (data.buttonLabel !== AMAZON_BUTTON_LABEL) {
    throw new Error('Amazonボタン文言が一致しません');
  }
  if (!data.categories || typeof data.categories !== 'object') {
    throw new Error('amazon-associates.json に categories がありません');
  }

  const siteSlugs = (site.categories || []).map((c) => c.slug);
  for (const key of AMAZON_CATEGORY_KEYS) {
    if (!siteSlugs.includes(key)) {
      throw new Error(`サイト設定に分野がありません: ${key}`);
    }
    const items = data.categories[key];
    if (!Array.isArray(items) || items.length !== 3) {
      throw new Error(`${key}: Amazonアイテムは3件である必要があります`);
    }
    items.forEach((item, i) => {
      const label = `${key}[${i}]`;
      if (!item || typeof item !== 'object') throw new Error(`${label}: アイテムが不正です`);
      assertPlainText(item.title, `${label}.title`);
      assertPlainText(item.query, `${label}.query`);
      assertPlainText(item.description, `${label}.description`);
      if (item.buttonLabel !== AMAZON_BUTTON_LABEL) {
        throw new Error(`${label}.buttonLabel が ${AMAZON_BUTTON_LABEL} ではありません`);
      }
      const href = amazonSearchUrl(item.query, data.trackingId);
      if (!href.startsWith('https://www.amazon.co.jp/s?k=')) {
        throw new Error(`${label}: 検索URLではありません`);
      }
      if (!href.includes(`tag=${AMAZON_TRACKING_ID}`)) {
        throw new Error(`${label}: Tracking ID がありません`);
      }
      if (ASIN_RE.test(href)) {
        throw new Error(`${label}: 商品詳細URLです`);
      }
    });
  }

  const extra = Object.keys(data.categories).filter((k) => !AMAZON_CATEGORY_KEYS.includes(k));
  if (extra.length) {
    throw new Error(`未知のAmazon分野があります: ${extra.join(', ')}`);
  }

  if (!Array.isArray(data.homeFeatured) || data.homeFeatured.length !== 4) {
    throw new Error('homeFeatured は4件である必要があります');
  }
  const seen = new Set();
  for (const feat of data.homeFeatured) {
    if (!feat || !AMAZON_CATEGORY_KEYS.includes(feat.category)) {
      throw new Error('homeFeatured の分野が不正です');
    }
    if (!Number.isInteger(feat.index) || feat.index < 0 || feat.index > 2) {
      throw new Error(`homeFeatured の index が不正です: ${feat.category}`);
    }
    if (seen.has(feat.category)) {
      throw new Error(`homeFeatured の分野が重複しています: ${feat.category}`);
    }
    seen.add(feat.category);
  }
  if (seen.size !== 4) {
    throw new Error('homeFeatured は4分野から1件ずつである必要があります');
  }
}

export function itemsForCategory(data, categoryKey) {
  const items = data.categories[categoryKey];
  if (!items) throw new Error(`Amazonアイテムがありません: ${categoryKey}`);
  return items;
}

export function homeFeaturedItems(data) {
  return data.homeFeatured.map((feat) => data.categories[feat.category][feat.index]);
}

export function amazonAnchorHtml(item, data, esc) {
  const href = amazonSearchUrl(item.query, data.trackingId);
  return `<a class="btn" href="${esc(href)}" target="_blank" rel="${AMAZON_REL}">${esc(item.buttonLabel)}</a>`;
}

export function amazonSectionHtml(items, data, esc) {
  const cards = items
    .map(
      (item) => `<article class="amazon-card">
        <h3>${esc(item.title)}</h3>
        <p>${esc(item.description)}</p>
        <p class="amazon-card__cta">${amazonAnchorHtml(item, data, esc)}</p>
      </article>`,
    )
    .join('');
  return `<section class="amazon-section" aria-labelledby="amazon-related-heading">
    <h2 id="amazon-related-heading">${esc(data.sectionTitle)}</h2>
    <p class="amazon-section__note">価格や在庫は Amazon.co.jp の検索結果で確認してください。当サイトでは金額を掲載しません。</p>
    <div class="amazon-grid">${cards}</div>
  </section>`;
}

export function amazonDisclosureHtml(disclosure, esc) {
  return `<p class="amazon-disclosure">${esc(disclosure)}</p>`;
}
