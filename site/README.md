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
| `data/affiliate-links.json` | ASPリンクの任意スロット。`null` のあいだは公式URL。`impressionUrl` があるときは計測用 1×1 画像を出す。A8.net は URL と `a8mat` を改変しない |
| `data/amazon-associates.json` | Amazonアソシエイトの Tracking ID、必須開示文、分野別の Amazon.co.jp 検索リンク |
| `content/site.json` | サイト設定。`webAnalyticsToken` が空のあいだは解析ビーコンを出さない |
| `lib/engine.mjs` | 計算モデル（ビルドとテストが使う） |
| `lib/affiliate.mjs` | ASPリンクの検証と、CTA／出典の組み立て |
| `public/simulator.js` | ブラウザ上の試算UI |
| `public/_headers` | 静的アセットの Cache-Control |
| `public/img/og/site.png` | 共通OGP画像（1200×630） |
| `build.mjs` | 静的HTML生成 |

デザインはオフホワイト背景 `#FAFAFA`、白サーフェス、チャコール本文 `#18181B`、アクセントのティール `#0D9488`。
