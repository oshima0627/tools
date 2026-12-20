# HANDOFF

最終更新: **2026-12-21**（もしもアフィリエイト案件914の弥生3サービスを登録。このファイルだけ読めば再開できる状態を保つ。継ぎ足さず書き直す。）

---

## 1. いま何をしているのか

業務ツール見積もり帳（https://tools.nexeed-lab.com/）は公開済み。もしもアフィリエイトで提携が確認できた弥生シリーズ3サービスだけ、広告リンクとインプレッション計測を入れている。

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
| ASPスロット | 弥生会計 Next / やよいの青色申告 オンライン / Misoca の3件を登録。残り21件は `null` |
| 運営者 | 大島 直孝 / info@nexeed-lab.com |

実装済み: トップのシミュレーター、4分野の比較ページ、個別ツールページ、運営者情報、プライバシーポリシー、サイトマップ、計算エンジン、自動テスト。OGP画像とメタタグ、`WebSite` / `Organization` を含む JSON-LD、静的アセットの `Cache-Control`、Cloudflare Web Analytics の設定口（`site/content/site.json` の `webAnalyticsToken`、初期値は空文字）。ASPリンクがある箇所では CTA と公式出典を分け、`rel="sponsored noopener noreferrer"` と `referrerpolicy="no-referrer-when-downgrade"` を付け、`impressionUrl` があるときだけ 1×1 の計測 `img` を出す。

### もしもアフィリエイト

| 項目 | 状況 |
|---|---|
| メディアID `710854`「業務ツール見積もり帳」 | 審査中 |
| 案件914（弥生シリーズ） | 提携中。弥生会計 Next（広告ID `14185`）、やよいの青色申告 オンライン（広告ID `12106`）、Misoca（広告ID `18404`）の自由テキストリンクを `site/data/affiliate-links.json` に反映済み（確認日 2026-12-21） |
| 案件4534（スマレジ・タイムカード） | 申請中。スロットは `null` のまま |

報酬単価は管理画面で確認できるまで書かない。リンクURLは 2026-12-21 にもしも管理画面から取得した値を改変せず使う。

## 2. 次にやること

1. **残りのASPリンク**。提携が成立し、管理画面で条件を確認できたサービスだけ `site/data/affiliate-links.json` を更新する。文字列URL、または `{ "url", "asp", "verifiedAt" または "checkedAt", "impressionUrl"? }`。`impressionUrl` は任意で、設定時は `https://` かつプレースホルダ禁止。報酬単価は確認できるまで書かない
2. **スマレジ・タイムカード（案件4534）**。提携完了後に管理画面のリンクを確認してから登録する
3. **公式料金の定期再確認**。月1回、全プランの公式料金ページを確認し `checkedAt` を更新する。90日超は「情報が古い可能性があります」を出す
4. **アクセス解析を入れる場合**。Cloudflare のサイトトークンを `webAnalyticsToken` に入れ、プライバシーポリシーへ Cloudflare Web Analytics による計測を追記する。トークンとポリシーの片方だけ更新するとビルドが失敗する

## 3. 判断待ち

| # | 内容 |
|---|---|
| 1 | Cloudflare Web Analytics を入れるか（入れる場合はトークン設定とプライバシーポリシー更新を同時に行う） |
| 2 | もしもメディアID `710854` の審査結果 |
| 3 | スマレジ・タイムカード（案件4534）の提携結果 |

## 4. 踏みやすい罠

- 料金JSONの金額・税区分・公式URLを「見やすく」書き換えない
- スマレジ・タイムカードを税抜へ換算しない
- 要見積もりに推測の月額を置かない
- マネーフォワード共通プランの基本料金を分野ごとに足さない
- キャンペーン価格で試算しない
- ASPリンクの表示テキストに公式URL文字列を出したまま、href だけ差し替えない
- `affiliate-links.json` に `http://` やプレースホルダURLを入れない
- もしものクリックURL・インプレッションURLを書き換えない
- 未提携スロット（スマレジ含む）を推測で埋めない

```bash
cd site && npm install && npm run build && npm test
```
