import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AMAZON_DISCLOSURE,
  AMAZON_REL,
  AMAZON_SECTION_TITLE,
  AMAZON_TRACKING_ID,
  amazonSearchUrl,
  validateAmazonAssociates,
} from '../lib/amazon.mjs';

const root = path.join(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const site = JSON.parse(fs.readFileSync(path.join(root, 'content/site.json'), 'utf8'));
const amazon = JSON.parse(fs.readFileSync(path.join(root, 'data/amazon-associates.json'), 'utf8'));

function walkHtml(dir, acc = []) {
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    if (fs.statSync(file).isDirectory()) walkHtml(file, acc);
    else if (name.endsWith('.html')) acc.push(file);
  }
  return acc;
}

function amazonAnchors(html) {
  return [...html.matchAll(/<a\b[^>]*href="([^"]*amazon\.co\.jp[^"]*)"[^>]*>/g)];
}

test('amazon tests rebuild dist first', () => {
  const r = spawnSync(process.execPath, ['build.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});

test('amazon-associates.json は Tracking ID と検索リンクだけを持つ', () => {
  validateAmazonAssociates(amazon, site);
  assert.equal(amazon.trackingId, AMAZON_TRACKING_ID);
  assert.equal(amazon.disclosure, AMAZON_DISCLOSURE);
  const raw = fs.readFileSync(path.join(root, 'data/amazon-associates.json'), 'utf8');
  assert.doesNotMatch(raw, /\/dp\/|\/gp\/product\/|\bB0[A-Z0-9]{8}\b/);
  assert.doesNotMatch(raw, /[0-9]+円|業界最安|絶対おすすめ/);
  for (const items of Object.values(amazon.categories)) {
    for (const item of items) {
      const href = amazonSearchUrl(item.query, amazon.trackingId);
      assert.equal(href.startsWith('https://www.amazon.co.jp/s?k='), true, item.query);
      assert.equal(href.includes(`tag=${AMAZON_TRACKING_ID}`), true, item.query);
    }
  }
});

test('生成ページすべてに Amazonアソシエイトの必須開示文がある', () => {
  const pages = walkHtml(dist);
  assert.ok(pages.length >= 30, `generated pages: ${pages.length}`);
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(dist, file);
    assert.equal(html.includes(AMAZON_DISCLOSURE), true, rel);
    assert.match(html, /class="note amazon-disclosure"/, rel);
  }
});

test('生成された Amazon リンクは Tracking ID と sponsored rel を持つ', () => {
  const pages = walkHtml(dist);
  let count = 0;
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(dist, file);
    for (const match of amazonAnchors(html)) {
      count += 1;
      const tag = match[0];
      const href = match[1].replaceAll('&amp;', '&');
      assert.equal(href.includes(`tag=${AMAZON_TRACKING_ID}`), true, `${rel} ${href}`);
      assert.match(href, /^https:\/\/www\.amazon\.co\.jp\/s\?k=/, `${rel} ${href}`);
      assert.doesNotMatch(href, /\/dp\/|\/gp\/product\//, `${rel} ${href}`);
      assert.match(tag, /target="_blank"/, `${rel} ${tag}`);
      assert.match(tag, new RegExp(`rel="${AMAZON_REL}"`), `${rel} ${tag}`);
    }
  }
  assert.ok(count > 0, 'Amazon links missing');
});

test('トップ・分野・ツールページは Amazon セクションを出し、既存表示を壊さない', () => {
  const home = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  assert.match(home, new RegExp(AMAZON_SECTION_TITLE));
  assert.equal((home.match(/class="amazon-card"/g) || []).length, 4);
  assert.ok(home.indexOf('id="simulator"') < home.indexOf('amazon-section'));
  assert.ok(home.indexOf('amazon-section') < home.indexOf('consult-card'));
  assert.match(home, /人数×機能別 月額・年額シミュレーター/);
  assert.match(home, /styles\.css\?v=[0-9a-f]{8}/);
  assert.match(home, /領収書・請求書スキャナー/);
  assert.match(home, /ICカードリーダー/);
  assert.match(home, /Web会議用スピーカーフォン・ヘッドセット/);
  assert.match(home, /インボイス制度・電子帳簿保存法の実務書/);

  const categories = {
    'accounting/index.html': '領収書 スキャナー 経理',
    'invoice-expense/index.html': 'ドキュメントスキャナー 電子帳簿保存',
    'attendance/index.html': 'ICカードリーダー FeliCa パソリ',
    'chat-groupware/index.html': 'Web会議 スピーカーフォン ヘッドセット',
  };
  for (const [file, query] of Object.entries(categories)) {
    const html = fs.readFileSync(path.join(dist, file), 'utf8');
    assert.match(html, new RegExp(AMAZON_SECTION_TITLE), file);
    assert.equal((html.match(/class="amazon-card"/g) || []).length, 3, file);
    assert.equal(html.includes(encodeURIComponent(query)), true, file);
    assert.match(html, /公式料金の比較表/, file);
    assert.match(html, /class="legal-notes"/, file);
  }

  const slack = fs.readFileSync(path.join(dist, 'tools/slack/index.html'), 'utf8');
  assert.match(slack, new RegExp(AMAZON_SECTION_TITLE));
  assert.equal((slack.match(/class="amazon-card"/g) || []).length, 3);
  assert.match(slack, /Webカメラ オンライン会議|Web%E3%82%AB%E3%83%A1%E3%83%A9/);
  assert.match(slack, /公式料金ページ（確認日: 2026-12-20）/);

  const yayoi = fs.readFileSync(path.join(dist, 'tools/yayoi-kaikei-next/index.html'), 'utf8');
  assert.match(yayoi, new RegExp(AMAZON_SECTION_TITLE));
  assert.equal(yayoi.includes('https://af.moshimo.com/af/c/click?a_id=6008347&amp;p_id=914&amp;pc_id=1138&amp;pl_id=14185'), true);
  assert.match(yayoi, /rel="sponsored noopener noreferrer"/);
  assert.match(yayoi, /referrerpolicy="no-referrer-when-downgrade"/);
  assert.equal(
    yayoi.includes(
      '<img src="https://i.moshimo.com/af/i/impression?a_id=6008347&amp;p_id=914&amp;pc_id=1138&amp;pl_id=14185" width="1" height="1" style="border:none;" loading="lazy" alt="">',
    ),
    true,
  );
});
