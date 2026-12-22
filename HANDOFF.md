# HANDOFF

最終更新: **2026-12-22**（お得情報バッジ、PRボタン文言、公式出典欄の整理。このファイルだけ読めば再開できる。）

---

## 1. いま何をしているのか

業務ツール見積もり帳（https://tools.nexeed-lab.com/）は公開済み。作業ブランチで、スマホ390pxで見つかったPR導線とお得情報の視認性を直した。料金JSONの金額・税区分・公式URL、もしも／A8.net のURLと計測、Amazonアソシエイトは変えていない。

| | |
|---|---|
| 公開URL | **https://tools.nexeed-lab.com/** |
| 公開経緯 | 2026-12-21〜22 に PR #1〜#8 が `main` へマージ済み。今回のUX修正は未マージ |
| 配信 | Cloudflare Workers（Worker名 `tools`）＋ Workers Builds Git 連携 |
| Git 連携 | Root directory `/site`、Build `npm run build`、Deploy `npx wrangler deploy` |
| Search Console | `sc-domain:nexeed-lab.com` へ `sitemap.xml` 送信済み |
| リポジトリ | `github.com/oshima0627/tools` |
| ソース | `site/` |
| 料金データ | `site/data/pricing-data.json`（61プラン、確認日 2026-12-20、原本ハッシュはテストで固定） |
| ASPスロット | もしも3件＋A8.net 4件を登録。残り17件は `null` |
| Amazon | Tracking ID `nexeedtools-22`。`site/data/amazon-associates.json` |
| 運営者 | 大島 直孝 / info@nexeed-lab.com |

実装済み: トップのシミュレーター、4分野の比較ページ、個別ツールページ、運営者情報、プライバシーポリシー、サイトマップ、計算エンジン、自動テスト。OGP、JSON-LD、`_headers`、`?v=` キャッシュバスト、弥生3サービスのもしもリンクと 1×1 計測、A8.net 会計4サービス、Amazon検索リンクと必須開示は維持している。

### 今回のUX修正（2026-12-22、未マージ）

- お得情報は `pricing-data.json` の `campaign` / `freeTrial` / `freePlan` だけを `site/lib/offers.mjs` で抽出し、ティール系バッジで出す。料金JSONは改変しない。キャンペーン価格は試算に使わない
- シミュレーター結果と比較カード（スマホ）はサービス単位。同一サービスのPRボタンは1つ
- CTA文言は「（サービス名）の公式サイトを見る（PR・広告）」または freee会計の「（サービス名）の申込ページを見る（PR・広告）」
- 公式出典欄はサービス単位。サービス名、公式料金URL、PRボタンを1組で出す。freee会計（法人）のように公式URLが2件でもPRボタンは1つ
- デスクトップ比較表はプラン行ごとの出典を残す（公式出典の近接表示のため）

### 表示金額（2026-12-21）

料金JSONは公式表記のまま。画面と `calculatePlan` / `combineResults` の数値だけ、次の規則で出す。

- `tax: excluded`: 消費税10%を加えた税込を主表示。注記に公式税抜額を残す
- `tax: included`（スマレジ・タイムカード）: 公式の税込額のまま。1.1倍しない
- `tax: not_stated` / `unknown`: 公式額のまま。「公式ページに税区分記載なし」
- 要見積もり: 月額は作らない
- マネーフォワード共通プランの基本料金は、税込にしたうえで複数分野でも1回だけ計上する

### UI（2026-12-22）

- 配色は `#FAFAFA` / `#FFFFFF` / `#18181B` / `#0D9488`
- トップはシミュレーターが先。Amazon関連アイテムはシミュレーター・4分野カードの下、Nexeed Lab 相談カードの上
- 分野ページとツール詳細は、比較・出典・注記の下に、その分野の Amazon 検索カード3件
- 全生成ページのフッターと、PR注記ブロックに「Amazonのアソシエイトとして、業務ツール見積もり帳は適格販売により収入を得ています。」
- Amazonリンクは `https://www.amazon.co.jp/s?k=<検索語>&tag=nexeedtools-22`。ASIN と静的価格は置かない。`rel="noopener noreferrer sponsored"`、`target="_blank"`
- ファーストビュー付近の meta-strip に「PR・広告を含む場合があります」
- お得情報バッジ: キャンペーンは塗り、無料トライアル／無料プランは枠線。注記は「公式記載のキャンペーンです。試算には使っていません。」

### もしもアフィリエイト

| 項目 | 状況 |
|---|---|
| メディアID `710854`「業務ツール見積もり帳」 | 審査中 |
| 案件914（弥生シリーズ） | 提携中。弥生会計 Next（広告ID `14185`）、やよいの青色申告 オンライン（広告ID `12106`）、Misoca（広告ID `18404`） |
| 案件4534（スマレジ・タイムカード） | 申請中。スロットは `null` のまま |

もしもリンクの `rel` は `sponsored noopener noreferrer`。計測画像は `width="1" height="1" style="border:none;" loading="lazy" alt=""`。

### A8.net（Site ID 002「業務ツール見積もり帳」）

URL と `a8mat` は登録値のまま。改変しない。`rel="noopener noreferrer nofollow sponsored"`、`referrerpolicy="no-referrer-when-downgrade"`。計測画像は `width="1" height="1" border="0" alt=""`。

| サービスID | プログラム | 遷移URL | 計測画像 |
|---|---|---|---|
| `mf-cloud-corp` | `s00000021185001` | `https://px.a8.net/svt/ejp?a8mat=4BIWSN+D2CHGA+4JGQ+5YJRM` | `https://www12.a8.net/0.gif?a8mat=4BIWSN+D2CHGA+4JGQ+5YJRM` |
| `mf-cloud-ind` | `s00000021185002` | `https://px.a8.net/svt/ejp?a8mat=4BIWSN+D4Q7VE+4JGQ+BX3J6` | `https://www10.a8.net/0.gif?a8mat=4BIWSN+D4Q7VE+4JGQ+BX3J6` |
| `freee-accounting-corp` / `freee-accounting-ind` | `s00000017718057`（株式会社Wiz） | `https://px.a8.net/svt/ejp?a8mat=4BIWSN+D6IIOQ+3SPO+9FDI8Y` | `https://www11.a8.net/0.gif?a8mat=4BIWSN+D6IIOQ+3SPO+9FDI8Y` |

freee会計のCTAは「（サービス名）の申込ページを見る（PR・広告）」／「（サービス名）の申込ページ（PR）」とし、株式会社Wizの申込導線である旨を注記する。マネーフォワードは「（サービス名）の公式サイトを見る（PR・広告）」とする。

報酬単価は管理画面で確認できるまで書かない。

検証: `cd site && npm run build && npm test` は 69 件成功。ローカル `dist/` を 1280×900 と 390×844 で開き、トップのバッジとサービス単位CTA、会計ページの公式出典欄、A8 / もしも URL と 1×1 計測、freee の Wiz 注記を確認した。

## 2. 次にやること

1. **このUX修正の本番反映**。PR がマージされたら、公開URLでトップ・会計比較の表示、PR表記、A8 / もしも URL と 1×1 計測を再確認する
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
- お得情報バッジに、JSONへ未記録の割引・期限・キャンペーンを足さない
- `included` と `not_stated` / `unknown` に 1.1 を掛けない
- 要見積もりに推測の月額を置かない
- マネーフォワード共通プランの基本料金を分野ごとに足さない
- キャンペーン価格で試算しない
- もしものクリックURL・インプレッションURLを書き換えない
- A8.net の遷移URL・計測画像URL・`a8mat` を書き換えない
- freee会計の A8 リンクを公式サイトだと誤認させるCTAにしない
- Amazon に ASIN や静的価格を置かない。検索URLと Tracking ID だけを使う
- シミュレーターの上に Amazon 枠を出さない
- HTMLの CSS/JS 参照から `?v=` を外さない

```bash
cd site && npm install && npm run build && npm test
```
