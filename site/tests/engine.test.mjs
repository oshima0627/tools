import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  applyDisplayTax,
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
  assert.equal(r.taxLabel, '公式ページに税区分記載なし');
  assert.equal(r.displayMonthly, '4,625円（公式ページに税区分記載なし）');
  assert.notEqual(r.monthly, 925 * 5 * 1.1);
});

test('per_user: Chatwork プロフェッショナルは最小5ユーザーを税込で出す', () => {
  const r = calculatePlan(byId['cw-pro'], { headcount: 2, cycle: 'monthly' });
  assert.equal(r.officialMonthly, 1440 * 5);
  assert.equal(r.monthly, (1440 * 5 * 11) / 10);
  assert.equal(r.displayMonthly, '7,920円（税込）');
  assert.match(r.notes.join(' '), /最小ユーザー数は5/);
  assert.match(r.notes.join(' '), /公式税抜: 月額 7,200円/);
});

test('base_plus_extra_users: freee会計スターター 年払い 5人は税込', () => {
  const r = calculatePlan(byId['freee-acc-corp-starter'], { headcount: 5, cycle: 'annual' });
  assert.equal(r.officialMonthly, 5480 + 2 * 300);
  assert.equal(r.monthly, 6688);
  assert.equal(r.displayMonthly, '6,688円（税込）');
  assert.match(r.notes.join(' '), /公式税抜: 月額 6,080円/);
});

test('base_plus_minimum: ジョブカンは機能数と最低利用料金を税込で出す', () => {
  const one = calculatePlan(byId['jobcan-paid'], { headcount: 5, cycle: 'monthly', features: ['出勤管理'] });
  assert.equal(one.officialMonthly, 2000);
  assert.equal(one.monthly, 2200);
  const four = calculatePlan(byId['jobcan-paid'], {
    headcount: 10,
    cycle: 'monthly',
    features: ['出勤管理', 'シフト管理', '休暇・申請管理', '工数管理'],
  });
  assert.equal(four.officialMonthly, 500 * 10);
  assert.equal(four.monthly, 5500);
  assert.match(four.notes.join(' '), /公式税抜は単価500円/);
});

test('quote: バクラク請求書受取は金額を作らない', () => {
  const r = calculatePlan(byId['bakuraku-invoice'], { headcount: 5, cycle: 'annual' });
  assert.equal(r.status, 'quote');
  assert.equal(r.monthly, null);
  assert.equal(r.displayMonthly, '要見積もり（公式非公開）');
});

test('quote floor: 楽楽精算は公式下限を税込で示し、月額は作らない', () => {
  const r = calculatePlan(byId['rakuraku-seisan'], { headcount: 20, cycle: 'monthly' });
  assert.equal(r.status, 'quote');
  assert.equal(r.monthly, null);
  assert.equal(r.displayMonthly, '要見積もり（公式下限: 33,000円〜・税込）');
  assert.match(r.notes.join(' '), /公式税抜: 30,000円/);
  assert.match(r.notes.join(' '), /推測の月額は出していません/);
});

test('flat: やよいの青色申告は年額一括を税込にし、キャンペーンを使わない', () => {
  const r = calculatePlan(byId['yayoi-aoiro-self'], { headcount: 1, cycle: 'annual' });
  assert.equal(r.officialAnnual, 11800);
  assert.equal(r.annual, 12980);
  assert.equal(r.monthly, 12980 / 12);
  assert.match(r.displayAnnual, /12,980円（税込）/);
  assert.match(r.notes.join(' '), /キャンペーン/);
  assert.match(r.notes.join(' '), /公式税抜: 月額/);
});

test('スマレジ・タイムカードは税込のまま、10名まで0円、二重に1.1倍しない', () => {
  const free = calculatePlan(byId['smaregi-standard'], { headcount: 10, cycle: 'monthly' });
  assert.equal(free.monthly, 0);
  assert.equal(free.taxLabel, '税込');
  const paid = calculatePlan(byId['smaregi-standard'], { headcount: 11, cycle: 'monthly' });
  assert.equal(paid.monthly, 1210);
  assert.notEqual(paid.monthly, 1331);
  assert.equal(paid.displayMonthly, '1,210円（税込）');
  const premium = calculatePlan(byId['smaregi-premium'], { headcount: 5, cycle: 'monthly' });
  assert.equal(premium.monthly, 2420);
  assert.equal(premium.displayMonthly, '2,420円（税込）');
});

test('KING OF TIME は税区分記載なしの金額を加算しない', () => {
  const r = calculatePlan(byId.kot, { headcount: 8, cycle: 'monthly' });
  assert.equal(r.monthly, 300 * 8);
  assert.equal(r.displayMonthly, '2,400円（公式ページに税区分記載なし）');
  assert.equal(taxLabel(byId.kot.tax), '公式ページに税区分記載なし');
  assert.match(r.notes.join(' '), /未確認の消費税加算はしていません/);
});

test('税抜2,980円は税込3,278円になる', () => {
  assert.equal(applyDisplayTax(2980, 'excluded'), 3278);
  assert.equal(applyDisplayTax(2980, 'included'), 2980);
  assert.equal(applyDisplayTax(2980, 'not_stated'), 2980);
  assert.equal(formatYen(applyDisplayTax(2980, 'excluded')), '3,278円');
});

test('マネーフォワード共通プランは複数分野でも基本料金を1回だけ計上する', () => {
  const plan = byId['mf-corp-small'];
  const combined = combineResults([plan, plan, plan], {
    headcount: 3,
    cycle: 'annual',
    categories: ['accounting', 'invoice_expense', 'attendance'],
  }, data);
  assert.equal(combined.mfDeduped, true);
  assert.equal(combined.monthly, 4928);
  assert.equal(combined.displayMonthly, '4,928円（税込）');
  assert.equal(combined.hasUnstatedTax, false);
  assert.match(combined.notes.join(' '), /1回だけ/);
});

test('税区分記載なしを含む合算は公式金額のまま注意を付ける', () => {
  const combined = combineResults([byId.kot, byId['slack-pro']], {
    headcount: 5,
    cycle: 'monthly',
    categories: ['attendance', 'chat_groupware'],
  }, data);
  assert.equal(combined.complete, true);
  assert.equal(combined.monthly, 300 * 5 + 1050 * 5);
  assert.equal(combined.hasUnstatedTax, true);
  assert.equal(combined.displayMonthly, '6,750円');
  assert.match(combined.notes.join(' '), /税区分の記載がないプランを含む/);
  assert.doesNotMatch(combined.displayMonthly, /税込/);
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
