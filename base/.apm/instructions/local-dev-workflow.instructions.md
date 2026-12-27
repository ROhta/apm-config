---
description: ローカル開発時のフロー (実装完了から PR 作成) を superpowers 系スキルで定義。PR レビュー応答ループは review-response-loop ルールに委譲
applyTo: "**"
---

# ローカル開発ワークフロー (AI エージェント向け)

このリポジトリでローカル開発を進める AI エージェントは、以下のワークフローに従う。

## 作業開始時のスキル確認（全リポジトリ共通）

作業を始める前に `using-superpowers` スキルを読み、以降はその方針で使えるスキルを選ぶ。配信物にはセッション開始時の自動読み込みフックが含まれないため、エージェント自身が読み込む。

- 特定のタスクを任されたサブエージェントは対象外。
- Spec Kit 採用リポジトリでは、speckit-workflow の「superpowers スキルとの使い分け」が優先する。

## 適用対象

以降の手順は **superpowers 系スキルを用いるリポジトリ**向けの手順。**Spec Kit 採用リポジトリ**は、以降の手順ではなく **speckit-workflow の開発フロー**に従い、以下の superpowers ベースの手順（存在確認・§2 のスキル駆動 PR 作成）は使わない。

判定（いずれかが真なら Spec Kit 採用リポジトリ）:

- `apm.yml` の `dependencies.apm` が `ROhta/apm-config/speckit` を参照している
- `speckit-workflow` 指示の生成物が存在する（例: `.github/instructions/speckit-workflow.instructions.md` または `.claude/rules/speckit-workflow.md`）

## 前提: superpowers の存在確認

本ワークフローは [superpowers](https://github.com/obra/superpowers) 系スキル
(`verification-before-completion` / `requesting-code-review` / `receiving-code-review`
/ `finishing-a-development-branch`) が利用可能であることを前提とする。

- 起動時に、上記 4 スキル（実行環境によっては同等のスキル集）が呼び出せることを確認する（例: Claude Code なら `Skill` ツールから）。

利用できない場合は、ユーザーに次のように案内し、本ワークフローの実行をその場で中断する。

> superpowers が見つかりません。
> 当リポジトリのローカル開発フローを実行するには superpowers のインストールが必要です。
> インストール後に再度同じ指示をお願いします。

## 1. ブランチとコミット

commit-pr ルールに従う。

## 2. 実装完了から PR 作成まで

実装が完了したと判断した時点で、以下を順に実行する。**前ステップが完了するまで次に進まない。**

1. `verification-before-completion` を起動し、検証 (lint / typecheck / 実機動作) を完遂する。品質ゲートの具体的なコマンドは各リポジトリの setup / lint 系 instructions に従う
2. 検証が通ったら `requesting-code-review` を起動し、レビュー依頼側ワークフローを開始する
3. レビュー結果が返ってきたら `receiving-code-review` を起動してフィードバックに対応する
4. 対応が完了したら `finishing-a-development-branch` を起動し、選択肢「2」を選んで PR を作成する

各ステップで失敗した場合は次に進まず、失敗の根本原因を解決してから再実行する。

PR の本文・タイトル・assignee は commit-pr ルールに従う。

## 3. PR レビュー応答ループ (PR 作成 / push 毎)

PR 作成・push 後の自走レビュー応答ループ（検知 → 妥当性判断 → 対応 → resolve まで繰り返し）は **review-response-loop ルール**に従う。このループは superpowers の有無に依存しない共通手順として base から配信される（`.github/instructions/review-response-loop.instructions.md` / `.claude/rules/review-response-loop.md`）。

## 関連ルール

- PR 作成・push 後の自走レビュー応答ループは review-response-loop ルールを参照
- レビュー応答の文章ルールは共通パッケージ `ROhta/apm-config/base` の pr-review ルールから配信。生成物は `.github/instructions/pr-review.instructions.md` / `.claude/rules/pr-review.md`
- 開発フロー (ブランチ〜マージ〜リリース) の高レベル順序は dev-workflow ルールを参照
