---
name: common-files
description: PR テンプレート・release.yml・Copilot 向けスタブ・.gitignore の APM 部分を、共通のひな形に揃える。新しいリポジトリの初期設定や、共通ファイルの差分を直すときに使う。
---

# 共通ファイルを揃える

apm が直接配信できない共通ファイルを、このスキルの `templates/` から写す。ひな形の Source of Truth は `ROhta/apm-config` の `base/.apm/skills/common-files/templates/`。

| ひな形 | 写す先 |
| --- | --- |
| `PULL_REQUEST_TEMPLATE.md` | `.github/PULL_REQUEST_TEMPLATE.md` |
| `release.yml` | `.github/release.yml` |
| `copilot-instructions.md` | `.github/copilot-instructions.md` |
| `gitignore-apm.txt` | `.gitignore` の APM 部分 |

## 手順

1. 写す先に既存のファイルがあれば、ひな形との差分を確認する。
2. リポジトリ固有の内容（追加の確認項目、独自のラベル名など）は残し、共通部分だけをひな形に合わせる。固有かどうか判断できない差分は、ユーザーに確認する。
3. `release.yml` のラベルがリポジトリに存在するかを `gh label list` で確認する。足りないラベルは一覧にして報告し、作成は了承を得てから行う。
4. `.gitignore` は、既存の APM 部分をひな形で置き換える。
   - Spec Kit 採用リポジトリでは、`.claude/skills/` の行を次の 2 行に替える: `.claude/skills/*` と `!.claude/skills/speckit-*/`
   - 変更後に `git status` を確認し、追跡中のファイルが対象から外れていないかを `git ls-files -ci --exclude-standard` で確かめる。
5. 変更は commit-pr ルールに従って PR にする。

ひな形そのものを直したい場合は、写した先ではなく apm-config を編集する。
