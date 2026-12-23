import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { officialHref } from '../lib/engine.mjs';
import { affiliateCtaCopy, sourceGroupHtml } from '../lib/affiliate.mjs';
import { displayCampaignText, groupPlansByService, offerBadgesHtml, planOffers } from '../lib/offers.mjs';

const root = path.join(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const pricingRaw = fs.readFileSync(path.join(root, 'data/pricing-data.json'));
const pricing = JSON.parse(pricingRaw.toString('utf8'));
const affiliate = JSON.parse(fs.readFileSync(path.join(root, 'data/affiliate-links.json'), 'utf8'));
const SOURCE_SHA256 = '34814e90709ed6ee15d5318b3e537e2129e0c2d5343a9ffa826b38d96c79c805';

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function byId(id) {
  return pricing.plans.find((plan) => plan.id === id);
}

test('offers tests rebuild dist first', () => {
  const r = spawnSync(process.execPath, ['build.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});

test('お得情報の抽出は料金JSON原本を改変しない', () => {
  assert.equal(crypto.createHash('sha256').update(pricingRaw).digest('hex'), SOURCE_SHA256);
});

test('バッジ文言は campaign / freeTrial / freePlan の記録だけを使う', () => {
  const misoca = byId('misoca-15');
  const gws = byId('gws-starter');
  const yayoi = byId('yayoi-aoiro-self');
  const slack = byId('slack-pro');
  const mfQuote = byId('mf-corp-enterprise');

  assert.deepEqual(
    planOffers(misoca).map((offer) => offer.text),
    ['年契約は初年度無償キャンペーン（2027年3月31日申込分まで、月契約は対象外）', '無料プランあり'],
  );
  assert.equal(displayCampaignText(gws.campaign), '新規向け最初の3か月間50%オフ表示あり');
  assert.deepEqual(
    planOffers(gws).map((offer) => offer.text),
    ['新規向け最初の3か月間50%オフ表示あり', '14日間無料'],
  );
  assert.deepEqual(
    planOffers(yayoi).map((offer) => offer.text),
    ['初年度0円（1年間無料キャンペーン中、1事業者1回）'],
  );
  assert.deepEqual(
    planOffers(slack).map((offer) => offer.text),
    ['新規チーム向けに3か月間50%オフの期間限定オファー表示あり', '無料プランあり'],
  );
  assert.equal(planOffers(mfQuote).length, 0);

  for (const plan of pricing.plans) {
    for (const offer of planOffers(plan)) {
      if (offer.source === 'campaign') {
        assert.equal(offer.text, displayCampaignText(plan.campaign), plan.id);
        assert.equal(String(plan.campaign).includes(offer.text) || displayCampaignText(plan.campaign) === offer.text, true, plan.id);
      } else if (offer.source === 'freeTrial') {
        assert.equal(offer.text, plan.freeTrial, plan.id);
      } else if (offer.source === 'freePlan') {
        assert.equal(plan.freePlan, true, plan.id);
        assert.equal(offer.text, '無料プランあり', plan.id);
      } else {
        assert.fail(`${plan.id}: 未知の出典 ${offer.source}`);
      }
      assert.doesNotMatch(offer.text, /業界最安|絶対おすすめ|今だけ|必ずお得/);
    }
  }
});

test('比較ページと比較表は確認済みお得情報をバッジで出す', () => {
  const invoice = fs.readFileSync(path.join(dist, 'invoice-expense/index.html'), 'utf8');
  const chat = fs.readFileSync(path.join(dist, 'chat-groupware/index.html'), 'utf8');
  const accounting = fs.readFileSync(path.join(dist, 'accounting/index.html'), 'utf8');
  assert.match(invoice, /class="offer-badge offer-badge--campaign"/);
  assert.match(invoice, /年契約は初年度無償キャンペーン（2027年3月31日申込分まで、月契約は対象外）/);
  assert.match(chat, /新規向け最初の3か月間50%オフ表示あり/);
  assert.match(chat, /新規チーム向けに3か月間50%オフの期間限定オファー表示あり/);
  assert.match(accounting, /初年度0円（1年間無料キャンペーン中、1事業者1回）/);
  assert.match(accounting, /30日間無料お試し（クレジットカード登録不要）/);
  assert.match(invoice, /公式記載のキャンペーンです。試算には使っていません。/);
  assert.doesNotMatch(invoice, /業界最安|絶対おすすめ|キャンペーン価格で試算/);
  const html = offerBadgesHtml(byId('misoca-100'), esc);
  assert.match(html, /offer-badge--campaign/);
  assert.match(html, /年契約は初年度無償キャンペーン/);
});

test('CTA文言はサービス名と公式／Wiz申込の違いを示す', () => {
  const mf = byId('mf-cloud-corp') || pricing.plans.find((plan) => plan.serviceId === 'mf-cloud-corp');
  const freee = pricing.plans.find((plan) => plan.serviceId === 'freee-accounting-corp');
  const yayoi = pricing.plans.find((plan) => plan.serviceId === 'yayoi-kaikei-next');
  const mfCopy = affiliateCtaCopy(mf, officialHref(mf, affiliate));
  const freeeCopy = affiliateCtaCopy(freee, officialHref(freee, affiliate));
  const yayoiCopy = affiliateCtaCopy(yayoi, officialHref(yayoi, affiliate));
  assert.equal(mfCopy.sourceLabel, 'マネーフォワード クラウド（法人・共通プラン）の公式サイトを見る（PR・広告）');
  assert.equal(freeeCopy.sourceLabel, 'freee会計（法人）の申込ページを見る（PR・広告）');
  assert.equal(yayoiCopy.sourceLabel, '弥生会計 Nextの公式サイトを見る（PR・広告）');
  assert.doesNotMatch(freeeCopy.sourceLabel, /公式サイトを見る/);
});

test('公式出典欄はサービス名つきで、同一サービスのPRボタンを重複させない', () => {
  const accounting = fs.readFileSync(path.join(dist, 'accounting/index.html'), 'utf8');
  const sourceStart = accounting.indexOf('<h2>公式出典</h2>');
  assert.ok(sourceStart > 0);
  const sourceHtml = accounting.slice(sourceStart, accounting.indexOf('class="legal-notes"'));
  const services = [
    'freee会計（法人）',
    'freee会計（個人事業主）',
    'マネーフォワード クラウド（法人・共通プラン）',
    'マネーフォワード クラウド確定申告（個人）',
    '弥生会計 Next',
    'やよいの青色申告 オンライン',
  ];
  for (const name of services) {
    assert.match(sourceHtml, new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), name);
  }
  assert.equal((sourceHtml.match(/<article class="source-item/g) || []).length, 6);
  assert.equal((sourceHtml.match(/class="btn btn-cta"/g) || []).length, 6);
  assert.equal((sourceHtml.match(/申込ページを見る(?:<span class="cta-pr">)?（PR・広告）/g) || []).length, 2);
  assert.match(sourceHtml, /freee会計（法人）の申込ページを見る(?:<span class="cta-pr">)?（PR・広告）/);
  assert.match(sourceHtml, /弥生会計 Nextの公式サイトを見る(?:<span class="cta-pr">)?（PR・広告）/);
  assert.match(sourceHtml, /https:\/\/www\.freee\.co\.jp\/accounting\/new-corporation\/pricing\//);
  assert.match(sourceHtml, /https:\/\/www\.freee\.co\.jp\/accounting\/small-medium\/pricing\//);
  assert.doesNotMatch(sourceHtml, /<a class="btn btn-cta"[^>]*>(?:<span class="cta-label">)?公式サイトを見る/);
  assert.doesNotMatch(sourceHtml, /<a class="btn btn-cta"[^>]*>(?:<span class="cta-label">)?申込ページを見る/);
  assert.match(sourceHtml, /class="cta-pr"/);

  const groups = groupPlansByService(pricing.plans.filter((plan) => plan.category === 'accounting' || (plan.alsoCategories || []).includes('accounting')));
  const freeeGroup = groups.find((group) => group.serviceId === 'freee-accounting-corp');
  const html = sourceGroupHtml(freeeGroup, affiliate, esc);
  assert.equal((html.match(/class="btn btn-cta"/g) || []).length, 1);
  assert.equal((html.match(/www11\.a8\.net\/0\.gif/g) || []).length, 1);
});

test('シミュレーターJSはサービス単位の結果カードとお得情報バッジを出す', () => {
  const js = fs.readFileSync(path.join(dist, 'simulator.js'), 'utf8');
  const engine = fs.readFileSync(path.join(dist, 'engine.js'), 'utf8');
  assert.match(js, /groupRowsByService/);
  assert.match(js, /sim-service/);
  assert.match(js, /offer-badges|offerBadgesHtml/);
  assert.match(engine, /function planOffers/);
  assert.match(engine, /function offerBadgesHtml/);
  assert.match(engine, /無料プランあり/);
});
