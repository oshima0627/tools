import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  calculatePlan,
  combineResults,
  formatYen,
  officialHref,
  simulate,
  taxLabel,
} from '../lib/engine.mjs';

const data = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data/pricing-data.json'), 'utf8'));
const byId = Object.fromEntries(data.plans.map((p) => [p.id, p]));

test('per_user: Slack プロ 年払い 5人', () => {
  const r = calculatePlan(byId['slack-pro'], { headcount: 5, cycle: 'annual' });
  assert.equal(r.status, 'priced');
  assert.equal(r.monthly, 925 * 5);
  assert.equal(r.annual, 925 * 5 * 12);
  assert.equal(r.tax, 'not_stated');
  assert.equal(r.taxLabel, '税区分記載なし（公式ページ準拠）');
});

test('per_user: Chatwork プロフェッショナルは最小5ユーザー', () => {
  const r = calculatePlan(byId['cw-pro'], { headcount: 2, cycle: 'monthly' });
  assert.equal(r.monthly, 1440 * 5);
  assert.match(r.notes.join(' '), /最小ユーザー数は5/);
});

test('base_plus_extra_users: freee会計スターター 年払い 5人', () => {
  const r = calculatePlan(byId['freee-acc-corp-starter'], { headcount: 5, cycle: 'annual' });
  assert.equal(r.monthly, 5480 + 2 * 300);
});

test('base_plus_minimum: ジョブカンは機能数と最低利用料金', () => {
  const one = calculatePlan(byId['jobcan-paid'], { headcount: 5, cycle: 'monthly', features: ['出勤管理'] });
  assert.equal(one.monthly, 2000);
  const four = calculatePlan(byId['jobcan-paid'], {
    headcount: 10,
    cycle: 'monthly',
    features: ['出勤管理', 'シフト管理', '休暇・申請管理', '工数管理'],
  });
  assert.equal(four.monthly, 500 * 10);
});

test('quote: バクラク請求書受取は金額を作らない', () => {
  const r = calculatePlan(byId['bakuraku-invoice'], { headcount: 5, cycle: 'annual' });
  assert.equal(r.status, 'quote');
  assert.equal(r.monthly, null);
  assert.equal(r.displayMonthly, '要見積もり（公式非公開）');
});

test('quote floor: 楽楽精算は公式下限だけ出す', () => {
  const r = calculatePlan(byId['rakuraku-seisan'], { headcount: 20, cycle: 'monthly' });
  assert.equal(r.status, 'quote');
  assert.equal(r.monthly, null);
  assert.match(r.displayMonthly, /要見積もり（公式下限: 30,000円〜）/);
});

test('flat: やよいの青色申告は年額一括を優先しキャンペーンを使わない', () => {
  const r = calculatePlan(byId['yayoi-aoiro-self'], { headcount: 1, cycle: 'annual' });
  assert.equal(r.annual, 11800);
  assert.equal(r.monthly, 11800 / 12);
  assert.match(r.notes.join(' '), /キャンペーン/);
});

test('スマレジ・タイムカードは税込のまま、10名まで0円', () => {
  const free = calculatePlan(byId['smaregi-standard'], { headcount: 10, cycle: 'monthly' });
  assert.equal(free.monthly, 0);
  assert.equal(free.taxLabel, '税込');
  const paid = calculatePlan(byId['smaregi-standard'], { headcount: 11, cycle: 'monthly' });
  assert.equal(paid.monthly, 1210);
  assert.match(paid.displayMonthly, /税込/);
});

test('KING OF TIME は税区分記載なし', () => {
  const r = calculatePlan(byId.kot, { headcount: 8, cycle: 'monthly' });
  assert.equal(r.monthly, 300 * 8);
  assert.equal(taxLabel(byId.kot.tax), '税区分記載なし（公式ページ準拠）');
});

test('マネーフォワード共通プランは複数分野でも基本料金を1回だけ計上する', () => {
  const plan = byId['mf-corp-small'];
  const combined = combineResults([plan, plan, plan], {
    headcount: 3,
    cycle: 'annual',
    categories: ['accounting', 'invoice_expense', 'attendance'],
  }, data);
  assert.equal(combined.mfDeduped, true);
  assert.equal(combined.monthly, 4480);
  assert.match(combined.notes.join(' '), /1回だけ/);
});

test('simulate は分野ごとに結果を返す', () => {
  const sim = simulate(data, {
    audience: 'corporate',
    headcount: 5,
    cycle: 'annual',
    categories: ['accounting', 'attendance'],
  });
  assert.ok(sim.byCategory.accounting.length > 0);
  assert.ok(sim.byCategory.attendance.length > 0);
  assert.ok(sim.byCategory.accounting.some((r) => r.planId.startsWith('mf-corp-')));
});

test('formatYen', () => {
  assert.equal(formatYen(30000), '30,000円');
});

test('officialHref は ASP スロットが null なら公式URLを返す', () => {
  const plan = byId['slack-pro'];
  const link = officialHref(plan, { links: { slack: null } });
  assert.equal(link.href, plan.pricingUrl);
  assert.equal(link.sponsored, false);
});

test('officialHref はダミーASP URL を sponsored として返す', () => {
  const plan = byId['slack-pro'];
  const dummy = 'https://px.a8.net/svt/ejp?a8mat=3TESTSLOT01';
  const fromString = officialHref(plan, { links: { slack: dummy } });
  assert.equal(fromString.href, dummy);
  assert.equal(fromString.sponsored, true);
  const fromObject = officialHref(plan, { links: { slack: { url: dummy, asp: 'A8.net', checkedAt: '2026-12-20' } } });
  assert.equal(fromObject.href, dummy);
  assert.equal(fromObject.sponsored, true);
  assert.equal(fromObject.impressionUrl, null);
  const withImp = officialHref(plan, {
    links: {
      slack: {
        url: dummy,
        impressionUrl: 'https://px.a8.net/svt/impression?a8mat=3TESTSLOT01',
        asp: 'A8.net',
        verifiedAt: '2026-12-21',
      },
    },
  });
  assert.equal(withImp.impressionUrl, 'https://px.a8.net/svt/impression?a8mat=3TESTSLOT01');
});
