# HANDOFF

最終更新: **2026-12-23**（案D: スマホファースト・人数スライダー即見積もり型へ全面刷新。このファイルだけ読めば再開できる。）

---

## 1. いま何をしているのか

業務ツール見積もり帳（https://tools.nexeed-lab.com/）は公開済み。作業ブランチで、サイト全体を案D（スカイブルー × コーラルオレンジ × ホワイト × ライトシアン、3ステップUI）へ刷新した。料金JSONの金額・税区分・公式URL、もしも／A8.net のURLと計測、Amazonアソシエイトは変えていない。`main` 向け PR #10（https://github.com/oshima0627/tools/pull/10）。未マージ。

| | |
|---|---|
| 公開URL | **https://tools.nexeed-lab.com/** |
| 公開経緯 | 2026-12-21〜22 に PR #1〜#9 が `main` へマージ済み。案D刷新は未マージ |
| 配信 | Cloudflare Workers（Worker名 `tools`）＋ Workers Builds Git 連携 |
| Git 連携 | Root directory `/site`、Build `npm run build`、Deploy `npx wrangler deploy` |
| Search Console | `sc-domain:nexeed-lab.com` へ `sitemap.xml` 送信済み |
| リポジトリ | `github.com/oshima0627/tools` |
| ソース | `site/` |
| 料金データ | `site/data/pricing-data.json`（61プラン、確認日 2026-12-20、原本ハッシュはテストで固定） |
| ASPスロット | もしも3件＋A8.net 4件を登録。残り17件は `null` |
| Amazon | Tracking ID `nexeedtools-22`。`site/data/amazon-associates.json` |
| 運営者 | 大島 直孝 / info@nexeed-lab.com |

実装済み: トップの3ステップ即見積もり、4分野の比較ページ、個別ツールページ、運営者情報、プライバシーポリシー、サイトマップ、計算エンジン、自動テスト。OGP、JSON-LD、`_headers`、`?v=` キャッシュバスト、弥生3サービスのもしもリンクと 1×1 計測、A8.net 会計4サービス、Amazon検索リンクと必須開示は維持している。

### 案D刷新（2026-12-23、未マージ）

- 作業ブランチ `cursor/plan-d-mobile-slider-8acd`、PR https://github.com/oshima0627/tools/pull/10
- 配色は `#f0f9ff` / `#ffffff` / `#0f172a` / `#0284c7` / `#f97316` / `#e0f2fe`
- 全ページ共通ヘッダー: ロゴ＋「業務ツール見積もり帳」、要約バッジ（`3ステップ即見積もり`・`全24ツール`・`公式料金 2026-12-20確認`）、主要ナビ
- トップは STEP 1（人数スライダー、`1人 / 5人 / 10人 / 30人 / 50人`、法人／個人事業主、年払い（お得）／月払い）→ STEP 2（4分野タップ、税込最安目安を自動計算）→ STEP 3（サービス単位カード。PC 3カラム / スマホ縦積み）
- 結果カードの全プラン内訳・前提・出典は `<details>`。注記の長文連続を折りたたみ、トップの縦長を短縮した
- 提携済みサービス（もしも・A8.net）はコーラル枠＋確認済みお得バッジ＋`PR`＋コーラルCTA。同一画面でPRカードが続く場合は、非PRカードを挟めるときだけ間に入れる。会計の法人3サービスはすべて提携済みのため、その分野ではPRカードが連続する
- お得バッジは `site/lib/offers.mjs` が `campaign` / `freeTrial` / `freePlan` から出す。キャンペーン価格は試算に使わない
- CTA文言は「（サービス名）の公式サイトを見る（PR・広告）」または freee会計の「（サービス名）の申込ページを見る（PR・広告）」
- 全生成ページのフッター著作権行は `© 2026 業務ツール見積もり帳` のみ中央寄せ。`Nexeed Lab` と `大島 直孝` は著作権行に入れない
- Amazon関連アイテムはシミュレーターの下、Nexeed Lab 相談カードの上
- 分野ページとツール詳細は、比較・出典・注記の下に、その分野の Amazon 検索カード3件

### 表示金額（2026-12-21）

料金JSONは公式表記のまま。画面と `calculatePlan` / `combineResults` の数値だけ、次の規則で出す。

- `tax: excluded`: 消費税10%を加えた税込を主表示。注記に公式税抜額を残す
- `tax: included`（スマレジ・タイムカード）: 公式の税込額のまま。1.1倍しない
- `tax: not_stated` / `unknown`: 公式額のまま。「公式ページに税区分記載なし」
- 要見積もり: 月額は作らない
- マネーフォワード共通プランの基本料金は、税込にしたうえで複数分野でも1回だけ計上する

### もしもアフィリエイト

| 項目 | 状況 |
|---|---|
| メディアID `710854`「業務ツール見積もり帳」 | 審査中 |
| 案件914（弥生シリーズ） | 提携中。弥生会計 Next（広告ID `14185`）、やよいの青色申告 オンライン（広告ID `12106`）、Misoca（広告ID `18404`） |
| 案件4534（スマレジ・タイムカード） | 申請中。スロットは `null` のまま |

もしもリンクの `rel` は `sponsored noopener noreferrer`。計測画像は `width="1" height="1" style="border:none;" loading="lazy" alt=""`。`referrerpolicy="no-referrer-when-downgrade"`。

### A8.net（Site ID 002「業務ツール見積もり帳」）

URL と `a8mat` は登録値のまま。改変しない。`rel="noopener noreferrer nofollow sponsored"`、`referrerpolicy="no-referrer-when-downgrade"`。計測画像は `width="1" height="1" border="0" alt=""`。

| サービスID | プログラム | 遷移URL | 計測画像 |
|---|---|---|---|
| `mf-cloud-corp` | `s00000021185001` | `https://px.a8.net/svt/ejp?a8mat=4BIWSN+D2CHGA+4JGQ+5YJRM` | `https://www12.a8.net/0.gif?a8mat=4BIWSN+D2CHGA+4JGQ+5YJRM` |
| `mf-cloud-ind` | `s00000021185002` | `https://px.a8.net/svt/ejp?a8mat=4BIWSN+D4Q7VE+4JGQ+BX3J6` | `https://www10.a8.net/0.gif?a8mat=4BIWSN+D4Q7VE+4JGQ+BX3J6` |
| `freee-accounting-corp` / `freee-accounting-ind` | `s00000017718057`（株式会社Wiz） | `https://px.a8.net/svt/ejp?a8mat=4BIWSN+D6IIOQ+3SPO+9FDI8Y` | `https://www11.a8.net/0.gif?a8mat=4BIWSN+D6IIOQ+3SPO+9FDI8Y` |

freee会計のCTAは「（サービス名）の申込ページを見る（PR・広告）」／「（サービス名）の申込ページ（PR）」とし、株式会社Wizの申込導線である旨を注記する。マネーフォワードは「（サービス名）の公式サイトを見る（PR・広告）」とする。

報酬単価は管理画面で確認できるまで書かない。

検証: `cd site && npm run build && npm test` は 71 件成功。ローカル `dist/` を 1280×900 と 390×844 で開き、トップの3ステップ、分野タップ、個人事業主／月払い、カード折りたたみ、会計ページの公式出典、A8 / もしも URL と 1×1 計測、freee の Wiz 注記、フッター著作権行を確認した。トップの縦幅はデスクトップ約 2,107px、スマホ約 3,792px。横はみ出しは 0。分野比較ページは全プラン掲載のため、スマホでは依然として長い。

## 2. 次にやること

1. **案D刷新の本番反映**。PR がマージされたら、公開URLでトップ・会計比較の表示、PR表記、A8 / もしも URL と 1×1 計測を再確認する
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
- フッター著作権行に `Nexeed Lab` や運営者名を足さない
- 案Dモックの仮CTA（「30日間無料で試す」等）やダミー金額を流用しない

```bash
cd site && npm install && npm run build && npm test
```
