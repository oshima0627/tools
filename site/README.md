# site — 業務ツール見積もり帳（Cloudflare Workers Static Assets）

`content/` と `data/pricing-data.json` から HTML を生成し、`dist/` を Cloudflare Workers の Static Assets として配信する。Worker（`src/index.js`）はアセットへ渡す薄い層。

## デプロイ（Cloudflare Workers Builds）

| 設定 | 値 |
|---|---|
| リポジトリ | `oshima0627/tools` |
| 本番ブランチ | `main` |
| **Root directory** | **`/site`** |
| ビルドコマンド | `npm run build` |
| デプロイコマンド | `npx wrangler deploy` |

カスタムドメイン: `tools.nexeed-lab.com`（`wrangler.jsonc` の `custom_domain: true`）。

## コマンド

```bash
npm install
npm run build
npm test
npm run dev
npm run deploy
npm run clean
```

## 構成

| パス | 内容 |
|---|---|
| `data/pricing-data.json` | 公式料金の正。金額・税区分・URLを改変しない |
| `data/affiliate-links.json` | ASPリンクの任意スロット。`null` のあいだは公式URL |
| `lib/engine.mjs` | 計算モデル（ビルドとテストが使う） |
| `public/simulator.js` | ブラウザ上の試算UI |
| `build.mjs` | 静的HTML生成 |

デザインは sunpou と同じトークン（背景 `#fcfcfc`、本文 `#434347`、紺 `#213555`）。
