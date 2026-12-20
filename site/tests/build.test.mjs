import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.join(import.meta.dirname, '..');
const dist = path.join(root, 'dist');

test('build succeeds and writes required files', () => {
  const r = spawnSync(process.execPath, ['build.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  const required = [
    'index.html',
    'accounting/index.html',
    'invoice-expense/index.html',
    'attendance/index.html',
    'chat-groupware/index.html',
    'about/index.html',
    'privacy/index.html',
    'sitemap/index.html',
    'sitemap.xml',
    'robots.txt',
    '404.html',
    'styles.css',
    'simulator.js',
    'engine.js',
    'pricing-data.json',
    'tools/index.html',
  ];
  for (const file of required) {
    assert.equal(fs.existsSync(path.join(dist, file)), true, file);
  }
});

test('category pages cite official sources, tax labels, PR, JSON-LD, and Nexeed Lab', () => {
  const html = fs.readFileSync(path.join(dist, 'attendance/index.html'), 'utf8');
  assert.match(html, /公式料金ページ（確認日: 2026-12-20）|確認日: 2026-12-20/);
  assert.match(html, /税込/);
  assert.match(html, /税区分記載なし（公式ページ準拠）/);
  assert.match(html, /広告・PR/);
  assert.match(html, /BreadcrumbList/);
  assert.match(html, /WebPage/);
  assert.match(html, /https:\/\/nexeed-lab.com\//);
  assert.match(html, /simulator.js/);
});

test('invoice page shows quote-only labels without fabricated amounts', () => {
  const html = fs.readFileSync(path.join(dist, 'invoice-expense/index.html'), 'utf8');
  assert.match(html, /要見積もり（公式非公開）/);
  assert.match(html, /要見積もり（公式下限: 30,000円〜）/);
  assert.doesNotMatch(html, /業界最安|絶対おすすめ/);
});

test('home page has the live simulator', () => {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  assert.match(html, /人数×機能別 月額・年額シミュレーター/);
  assert.match(html, /id="simulator"/);
  assert.match(html, /engine.js/);
});
