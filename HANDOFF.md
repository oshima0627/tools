# HANDOFF

最終更新: **2026-12-21**（Amazonアソシエイト Tracking ID `nexeedtools-22` の検索リンクと必須開示を追加。このファイルだけ読めば再開できる。）

---

## 1. いま何をしているのか

業務ツール見積もり帳（https://tools.nexeed-lab.com/）は公開済み。作業ブランチで Amazonアソシエイトの検索リンクと必須開示文を入れた。料金JSONの金額・税区分・公式URL、もしもアフィリエイトの弥生3リンクは変えていない。

| | |
|---|---|
| 公開URL | **https://tools.nexeed-lab.com/** |
| 公開経緯 | 2026-12-21 に PR #1〜#6 が `main` へマージ済み。Amazonアソシエイト追加は未マージ |
| 配信 | Cloudflare Workers（Worker名 `tools`）＋ Workers Builds Git 連携 |
| Git 連携 | Root directory `/site`、Build `npm run build`、Deploy `npx wrangler deploy` |
| Search Console | `sc-domain:nexeed-lab.com` へ `sitemap.xml` 送信済み |
| リポジトリ | `github.com/oshima0627/tools` |
| ソース | `site/` |
| 料金データ | `site/data/pricing-data.json`（61プラン、確認日 2026-12-20、原本ハッシュはテストで固定） |
| ASPスロット | 弥生会計 Next / やよいの青色申告 オンライン / Misoca の3件を登録。残り21件は `null` |
| Amazon | Tracking ID `nexeedtools-22`。`site/data/amazon-associates.json` |
| 運営者 | 大島 直孝 / info@nexeed-lab.com |

実装済み: トップのシミュレーター、4分野の比較ページ、個別ツールページ、運営者情報、プライバシーポリシー、サイトマップ、計算エンジン、自動テスト。OGP、JSON-LD、`_headers`、`?v=` キャッシュバスト、`webAnalyticsToken` とプライバシーポリシーの整合、弥生3サービスのもしもリンクと 1×1 計測は維持している。

### 表示金額（2026-12-21）

料金JSONは公式表記のまま。画面と `calculatePlan` / `combineResults` の数値だけ、次の規則で出す。

- `tax: excluded`: 消費税10%を加えた税込を主表示。注記に公式税抜額を残す
- `tax: included`（スマレジ・タイムカード）: 公式の税込額のまま。1.1倍しない
- `tax: not_stated` / `unknown`: 公式額のまま。「公式ページに税区分記載なし」
- 要見積もり: 月額は作らない
- マネーフォワード共通プランの基本料金は、税込にしたうえで複数分野でも1回だけ計上する

### UI（2026-12-21）

- 配色は `#FAFAFA` / `#FFFFFF` / `#18181B` / `#0D9488`
- トップはシミュレーターが先。Amazon関連アイテムはシミュレーター・4分野カードの下、Nexeed Lab 相談カードの上
- 分野ページとツール詳細は、比較・出典・注記の下に、その分野の Amazon 検索カード3件
- 全生成ページのフッターと、PR注記ブロックに「Amazonのアソシエイトとして、業務ツール見積もり帳は適格販売により収入を得ています。」
- Amazonリンクは `https://www.amazon.co.jp/s?k=<検索語>&tag=nexeedtools-22`。ASIN と静的価格は置かない。`rel="noopener noreferrer sponsored"`、`target="_blank"`

### もしもアフィリエイト

| 項目 | 状況 |
|---|---|
| メディアID `710854`「業務ツール見積もり帳」 | 審査中 |
| 案件914（弥生シリーズ） | 提携中。弥生会計 Next（広告ID `14185`）、やよいの青色申告 オンライン（広告ID `12106`）、Misoca（広告ID `18404`） |
| 案件4534（スマレジ・タイムカード） | 申請中。スロットは `null` のまま |

報酬単価は管理画面で確認できるまで書かない。

検証: `cd site && npm run build && npm test` は 53 件成功。ヘッドレスChromeでトップ 1280×900 / 390×844 を開き、ファーストビューにシミュレーターがあり Amazon 枠が上に出ていないこと、ページ下部の Amazon カードとフッター開示文を確認した。

## 2. 次にやること

1. **この Amazon 追加の本番反映**。PR がマージされたら、公開URLでトップ・比較・弥生ページの表示、開示文、`tag=nexeedtools-22` を再確認する
2. **残りのASPリンク**。提携が成立し、管理画面で条件を確認できたサービスだけ `site/data/affiliate-links.json` を更新する
3. **スマレジ・タイムカード（案件4534）**。提携完了後に管理画面のリンクを確認してから登録する
4. **公式料金の定期再確認**。月1回、全プランの公式料金ページを確認し `checkedAt` を更新する
5. **アクセス解析を入れる場合**。Cloudflare のサイトトークンを `webAnalyticsToken` に入れ、プライバシーポリシーへ追記する

## 3. 判断待ち

| # | 内容 |
|---|---|
| 1 | Cloudflare Web Analytics を入れるか |
| 2 | もしもメディアID `710854` の審査結果 |
| 3 | スマレジ・タイムカード（案件4534）の提携結果 |

## 4. 踏みやすい罠

- 料金JSONの金額・税区分・公式URLを書き換えない
- `included` と `not_stated` / `unknown` に 1.1 を掛けない
- 要見積もりに推測の月額を置かない
- マネーフォワード共通プランの基本料金を分野ごとに足さない
- キャンペーン価格で試算しない
- もしものクリックURL・インプレッションURLを書き換えない
- Amazon に ASIN や静的価格を置かない。検索URLと Tracking ID だけを使う
- シミュレーターの上に Amazon 枠を出さない
- HTMLの CSS/JS 参照から `?v=` を外さない

```bash
cd site && npm install && npm run build && npm test
```
