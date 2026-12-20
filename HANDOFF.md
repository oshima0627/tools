# HANDOFF

最終更新: **2026-12-21**（PR #1 マージ後の公開状態。このファイルだけ読めば再開できる状態を保つ。継ぎ足さず書き直す。）

---

## 1. いま何をしているのか

業務ツール見積もり帳（https://tools.nexeed-lab.com/）は公開済み。ASPリンク差し替え前の表示修正と、初期運用（OGP・構造化データ・キャッシュ・解析設定口）を進めている。

| | |
|---|---|
| 公開URL | **https://tools.nexeed-lab.com/** |
| 公開経緯 | 2026-12-21 に PR #1 が `main` へマージ済み |
| 配信 | Cloudflare Workers（Worker名 `tools`）＋ Workers Builds Git 連携 |
| Git 連携 | Root directory `/site`、Build `npm run build`、Deploy `npx wrangler deploy` |
| Search Console | `sc-domain:nexeed-lab.com` へ `sitemap.xml` 送信済み |
| リポジトリ | `github.com/oshima0627/tools` |
| ソース | `site/` |
| 料金データ | `site/data/pricing-data.json`（61プラン、確認日 2026-12-20） |
| ASPスロット | `site/data/affiliate-links.json` の24件はすべて `null`（公式料金ページへ誘導） |
| 運営者 | 大島 直孝 / info@nexeed-lab.com |

実装済み: トップのシミュレーター、4分野の比較ページ、個別ツールページ、運営者情報、プライバシーポリシー、サイトマップ、計算エンジン、自動テスト。OGP画像とメタタグ、`WebSite` / `Organization` を含む JSON-LD、静的アセットの `Cache-Control`、Cloudflare Web Analytics の設定口（`site/content/site.json` の `webAnalyticsToken`、初期値は空文字）。

ASPリンクを入れるときは、表示文言と実リンク先が食い違わないこと、比較表とシミュレーターにも同じURL・`rel="sponsored noopener noreferrer"`・広告/PR表記が付くこと、ビルドとテストのURL検証を通すこと。

## 2. 次にやること

1. **ASPリンクの登録**。提携が成立し、管理画面で条件を確認できたサービスだけ `site/data/affiliate-links.json` を更新する。文字列URL、または `{ "url", "asp", "checkedAt" }`。報酬単価は確認できるまで書かない
2. **公式料金の定期再確認**。月1回、全プランの公式料金ページを確認し `checkedAt` を更新する。90日超は「情報が古い可能性があります」を出す
3. **アクセス解析を入れる場合**。Cloudflare のサイトトークンを `webAnalyticsToken` に入れ、プライバシーポリシーへ Cloudflare Web Analytics による計測を追記する。トークンとポリシーの片方だけ更新するとビルドが失敗する

## 3. 判断待ち

| # | 内容 |
|---|---|
| 1 | Cloudflare Web Analytics を入れるか（入れる場合はトークン設定とプライバシーポリシー更新を同時に行う） |

## 4. 踏みやすい罠

- 料金JSONの金額・税区分・公式URLを「見やすく」書き換えない
- スマレジ・タイムカードを税抜へ換算しない
- 要見積もりに推測の月額を置かない
- マネーフォワード共通プランの基本料金を分野ごとに足さない
- キャンペーン価格で試算しない
- ASPリンクの表示テキストに公式URL文字列を出したまま、href だけ差し替えない
- `affiliate-links.json` に `http://` やプレースホルダURLを入れない

```bash
cd site && npm install && npm run build && npm test
```
