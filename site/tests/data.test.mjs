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

test('affiliate-links.json は弥生3サービスともしも、会計4サービスとA8を登録し、残り17は null', () => {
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
  for (const key of keys) {
    if (registered[key]) assert.deepEqual(affiliate.links[key], registered[key], key);
    else assert.equal(affiliate.links[key], null, key);
  }
});
