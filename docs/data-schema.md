# 料金データスキーマと計算モデル

正は `site/data/pricing-data.json`。確認日は 2026-12-20。公式に無い項目は `null` または記載なしとし、推測値は入れない。

## スキーマ

設計仕様の TypeScript 型に合わせる。

- `tax`: `excluded` / `included` / `not_stated`。原本の `unknown`（バクラク請求書受取）は表示上「税区分記載なし（公式ページ準拠）」とする
- `model`: `per_user` / `base_plus_extra_users` / `per_user_with_minimum` / `flat` / `quote`
- 必須: `pricingUrl`, `checkedAt`
- ASPリンクは `site/data/affiliate-links.json` の任意スロット。`null` のあいだは公式料金URLを使う
- スロットに値を入れる場合は `https://` のURL文字列、または `{ "url", "asp", "verifiedAt" または "checkedAt", "impressionUrl"? }`。`http://`、プレースホルダ、未確定値はビルドとテストで拒否する
- `impressionUrl` は任意。設定するときは `https://` かつプレースホルダ禁止
- ASPリンクがあるときは、CTA（広告/PR表記、`rel="sponsored noopener noreferrer"`、`referrerpolicy="no-referrer-when-downgrade"`）と公式料金ページの出典を分けて出す。`impressionUrl` があるときは 1×1 の計測 `img` を併設する。比較表・シミュレーター・個別ページ・分野ページも同じ規則に従う

ビルドは `pricingUrl` / `checkedAt` が欠けたプランで失敗する。`checkedAt` から90日を超えたプランには「情報が古い可能性があります」を表示する。

## 計算モデル

料金は月あたりに正規化し、年額は公式の年額一括があればそれを優先、なければ月あたり × 12。

| モデル | 計算 |
|---|---|
| 1ユーザー単価型 | 単価 × ユーザー数。最小ユーザー数があれば `max(人数, 最小)` |
| 基本料金＋超過ユーザー単価型 | 基本料金 + max(0, 人数 − 含む人数) × 追加単価 |
| 1ユーザー単価＋最低利用料金型 | `max(最低利用料金, 単価 × 人数)`。ジョブカンは機能数で単価が変わる |
| 定額型 | 人数に依存しない固定額 |
| 要見積もり型 | 金額を出さない。公式下限がある場合のみ下限を注記 |

### 税

- 既定表示は税抜
- スマレジ・タイムカードは税込のまま。換算しない
- KING OF TIME、freee勤怠管理Plus、Slack は「税区分記載なし（公式ページ準拠）」

### マネーフォワード共通プラン

法人共通プランは会計・請求書・経費・勤怠にまたがる。複数分野を同時に試算するときは基本料金を1回だけ計上する。個別分野ページでは、同じ基本料金が他モジュールにも及ぶ旨を注記する。

### キャンペーン

初年度優待や期間限定割引は試算に使わず、通常価格で計算する。

## 更新手順

1. 各プランの公式料金ページを開く
2. 金額・税区分・人数条件・URLが変わっていれば JSON を更新する
3. 全プランの `checkedAt` を確認日に揃える
4. `cd site && npm run build && npm test`
5. 変更内容をコミットし、PR を出す
