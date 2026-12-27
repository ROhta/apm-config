---
description: ブランチ・コミット・PR 作成の共通ルール（superpowers / Spec Kit のどちらのフローでも従う）
applyTo: "**"
---

# ブランチ・コミット・PR の規則

## ブランチとコミット

- **`main` に直接コミットしない**。作業ごとにブランチを切る (例: `chore/...`、`feat/...`。Spec Kit の機能開発では `NNN-feature-...`)。
- コミットメッセージは Conventional Commits 形式 (`<type>(<scope>): <説明>`)、本文は日本語。
- コミット末尾のトレーラ (`Co-Authored-By:` / `Claude-Session:`) は環境が自動付与する場合がある。リポジトリの方針に従い、付与しない運用なら手で削除する。

## PR 作成

- PR 本文は `.github/PULL_REQUEST_TEMPLATE.md` が存在すればその項目を埋める形で記載する。スキルが提案する独自構成 (`## Summary` / `## Test plan` 等) は採用しない。
- チェックボックスはコミット前に検証済みの項目のみ `[x]`、Preview デプロイ待ちなど未確認のものは `[ ]` のまま残す。
- PR タイトルは Conventional Commits 形式で、本文と同じく日本語で書く。
- ラベルは dev-workflow ルールに従って付ける。
- PR の assignee には、コミットを作成した人間のユーザー (= 現在の `gh` CLI 認証ユーザー) を設定する。AI エージェントは GitHub アカウントを持たないため、`gh pr create --assignee @me`、または作成後に `gh pr edit <pr> --add-assignee @me` を使う。
