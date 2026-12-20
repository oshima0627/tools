import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const file = path.join(import.meta.dirname, '../data/pricing-data.json');
const raw = fs.readFileSync(file);
const data = JSON.parse(raw.toString('utf8'));
const SOURCE_SHA256 = '34814e90709ed6ee15d5318b3e537e2129e0c2d5343a9ffa826b38d96c79c805';

test('プランは61件で、確認済み原本と同一である', () => {
  assert.equal(data.plans.length, 61);
  assert.equal(crypto.createHash('sha256').update(raw).digest('hex'), SOURCE_SHA256);
});

test('全プランに公式URLと確認日 2026-12-20 がある', () => {
  for (const plan of data.plans) {
    assert.match(plan.pricingUrl, /^https:\/\//, plan.id);
    assert.equal(plan.checkedAt, '2026-12-20', plan.id);
  }
});

test('税区分と要見積もりの公式ラベルを保持する', () => {
  const smaregi = data.plans.filter((p) => p.serviceId === 'smaregi-timecard');
  assert.ok(smaregi.every((p) => p.tax === 'included'));
  for (const id of ['kot', 'freee-ttp', 'slack-pro', 'slack-bizplus', 'slack-free', 'slack-ent']) {
    const plan = data.plans.find((p) => p.id === id);
    assert.equal(plan.tax, 'not_stated', id);
  }
  assert.equal(data.plans.find((p) => p.id === 'bakuraku-invoice').quoteLabel, '要見積もり（公式非公開）');
  assert.equal(data.plans.find((p) => p.id === 'rakuraku-seisan').publishedFloor.monthlyFrom, 30000);
});

test('プレースホルダや捏造を示す文字列が無い', () => {
  const text = raw.toString('utf8');
  for (const bad of ['TODO', 'FIXME', 'lorem', 'placeholder', '仮の料金', '業界最安', '絶対おすすめ', 'example.com']) {
    assert.equal(text.includes(bad), false, bad);
  }
});

test('affiliate-links.json は弥生3サービスのみ登録し、残り21は null', () => {
  const affiliate = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data/affiliate-links.json'), 'utf8'));
  const keys = Object.keys(affiliate.links);
  assert.equal(keys.length, 24);
  const registered = {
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
  for (const key of keys) {
    if (registered[key]) assert.deepEqual(affiliate.links[key], registered[key], key);
    else assert.equal(affiliate.links[key], null, key);
  }
});
