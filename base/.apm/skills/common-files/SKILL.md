---
name: common-files
description: PR テンプレート・release.yml・Copilot 向けスタブ・mise の apm タスク・.gitignore の APM 部分の、共通のひな形。新しいリポジトリの初期設定や、共通ファイルを直したいときに使う。
---

# 共通ファイルを揃える

apm が直接配信できない共通ファイルのひな形。Source of Truth は `ROhta/apm-config` の `base/.apm/skills/common-files/templates/`。

| ひな形 | 写す先 | 写し方 |
| --- | --- | --- |
| `PULL_REQUEST_TEMPLATE.md` | `.github/PULL_REQUEST_TEMPLATE.md` | 丸ごと上書き |
| `release.yml` | `.github/release.yml` | 丸ごと上書き |
| `copilot-instructions.md` | `.github/copilot-instructions.md` | 丸ごと上書き |
| `mise-apm.toml` | `.config/mise/conf.d/apm-config.toml` | 丸ごと上書き |
| `gitignore-apm.txt` | `.gitignore` | `# >>> apm-config` から `# <<< apm-config` までを置き換え |

## 直したいとき

写した先ではなく、apm-config のひな形を編集する。マージすると、同期ワークフロー（`sync-consumers.yml`）が各リポジトリに更新 PR を作る。写した先だけを直しても、次の同期で上書きされる。

## 新しいリポジトリを用意するとき

1. `apm.yml` を作り、`apm install`、`apm compile`、`apm install` の順に実行する（2 回目の `apm install` で、`AGENTS.md` と重複する指示が片付く）。
2. apm-config の clone で `node scripts/sync-consumer.mjs <リポジトリのパス>` を実行し、共通ファイルを写す。以後は `mise run apm-sync` で 1 をまとめて実行できる。
3. `release.yml` のラベルがリポジトリに存在するかを `gh label list` で確認する。足りないラベルは一覧にして報告し、作成は了承を得てから行う。
4. `git ls-files -ci --exclude-standard` で、追跡中のファイルが `.gitignore` の対象になっていないかを確かめる。
5. 変更は commit-pr ルールに従って PR にする。
6. 以後の同期の対象に加えるため、apm-config の `sync-consumers.yml` の `matrix` に足し、同期用の GitHub App をリポジトリへインストールする（インストールはユーザーに頼む）。
