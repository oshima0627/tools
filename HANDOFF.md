# HANDOFF

最終更新: **2026-12-20**（初期スキャフォールド。このファイルだけ読めば再開できる状態を保つ。継ぎ足さず書き直す。）

---

## 1. いま何をしているのか

業務ツール見積もり帳（https://tools.nexeed-lab.com/）の初期リポジトリと静的サイトを置いた。

| | |
|---|---|
| 公開URL | **https://tools.nexeed-lab.com/**（Cloudflare 側の Git 連携は未設定） |
| リポジトリ | `github.com/oshima0627/tools` |
| ソース | `site/`（Root directory は `/site`） |
| 料金データ | `site/data/pricing-data.json`（61プラン、確認日 2026-12-20） |
| 運営者 | 大島 直孝 / info@nexeed-lab.com |

実装済み: トップのシミュレーター、4分野の比較ページ、個別ツールページ、運営者情報、プライバシーポリシー、サイトマップ、計算エンジン、自動テスト。

## 2. 次にやること

1. **Cloudflare Workers Builds の Git 連携**を `tools.nexeed-lab.com` 向けに設定する  
   Root directory: `/site` / Build: `npm run build` / Deploy: `npx wrangler deploy`
2. **ASPリンクの登録**。提携が成立し、管理画面で条件を確認できたサービスだけ `site/data/affiliate-links.json` を更新する。報酬単価は確認できるまで書かない
3. **公式料金の定期再確認**。月1回、全プランの公式料金ページを確認し `checkedAt` を更新する。90日超は「情報が古い可能性があります」を出す

## 3. 判断待ち

| # | 内容 |
|---|---|
| 1 | Cloudflare のカスタムドメイン `tools.nexeed-lab.com` をいつ接続するか |
| 2 | アクセス解析を入れるか（入れる場合はプライバシーポリシーを更新） |

## 4. 踏みやすい罠

- 料金JSONの金額・税区分・公式URLを「見やすく」書き換えない
- スマレジ・タイムカードを税抜へ換算しない
- 要見積もりに推測の月額を置かない
- マネーフォワード共通プランの基本料金を分野ごとに足さない
- キャンペーン価格で試算しない

```bash
cd site && npm install && npm run build && npm test
```
