---
description: APM (Agent Project Manager) を介した AI エージェント指示の運用ルール
applyTo: ".apm/**"
---

# APM 運用ルール

## Source of Truth

`.apm/instructions/*.instructions.md` がリポジトリ固有の AI エージェント向け指示の Source of Truth。ここを編集することで、Claude Code / Codex CLI / GitHub Copilot すべてに同じ指示が届く。

全リポジトリ共通の指示 (言語ルール・PR レビュー観点・開発/リリースフロー) は `apm.yml` の `dependencies.apm` で参照する共通パッケージ [`ROhta/apm-config/base`](https://github.com/ROhta/apm-config) が、共通 MCP サーバーセットは [`ROhta/apm-config/mcp-toolkit`](https://github.com/ROhta/apm-config) が Source of Truth。共通ルールを直したい場合は本リポジトリではなく apm-config を編集し、`apm update` で取り込む。

## APM CLI 本体のバージョン

APM CLI 本体 (`apm` バイナリ) のバージョンは `mise.toml` (`github:microsoft/apm`) を SSoT として管理する。更新は `mise.toml` の version を上げて `mise install` する。ロックファイルの形式が変わる更新 (0.35 以前から 1 系など) では、旧版が新しい `apm.lock.yaml` を読めない。版数と `apm.lock.yaml` を同じ PR で更新し、使っている端末もすべて上げる。`apm self-update` や `apm doctor` の更新催促には従わない (mise 管理外のグローバルインストールを増やさないため)。

## ファイルの管理方針

| パス | 役割 | リポジトリ追跡 |
| --- | --- | --- |
| `.apm/instructions/*.instructions.md` | **Source of Truth (instructions 用、人間が編集する)** | ✅ 追跡する |
| `apm.yml` の `dependencies.mcp` | リポジトリ固有 MCP 用 (人間が編集)。共通 MCP セットの SoT は apm-config/mcp-toolkit | ✅ 追跡する |
| `apm.yml` の `dependencies.apm` | **Source of Truth (APM パッケージ用、人間が編集する)** | ✅ 追跡する |
| `.github/copilot-instructions.md` | Copilot Code Review に SoT への参照を伝えるスタブ | ✅ 追跡する |
| `.github/instructions/pr-review.instructions.md` / `language.instructions.md` | `apm install` で生成 (base 由来)。クラウドの Copilot Code Review 用に例外的に追跡 | ✅ 追跡する |
| `.github/instructions/` のその他 (`*.instructions.md`) | `apm install` で生成。SoT は `.apm/` にあり重複のため追跡しない | ❌ 追跡しない |
| `.claude/rules/*.md` | `apm install` で生成 (Claude Code 用。`applyTo` で対象パスを絞った指示のみ) | ❌ 追跡しない |
| `CLAUDE.md` / `AGENTS.md` (各所) | `apm compile` で生成。常時適用の指示は `AGENTS.md` に入り、`CLAUDE.md` は `@AGENTS.md` で読み込む | ❌ 追跡しない |
| `.apm/agents/*.agent.md` | サブエージェント定義の Source of Truth (使うリポジトリのみ。人間が編集する)。frontmatter に `description` を書く (`name` は任意) | ✅ 追跡する |
| `.claude/agents/`, `.codex/agents/`, `.github/agents/` | `apm install` が `.apm/agents/` から生成する | ❌ 追跡しない |
| `apm.lock.yaml` | `apm install` で生成 (整合性検証・オーファン検出・厳密な再現性のため例外的に追跡) | ✅ 追跡する |
| `.mcp.json` | `apm install` で生成 (Claude Code / GitHub Copilot CLI 共通の MCP 設定) | ❌ 追跡しない |
| `.codex/config.toml` | `apm install` で生成 (Codex CLI MCP 設定) | ❌ 追跡しない |
| `apm_modules/`, `.agents/skills/`, `.claude/skills/`, `.claude/commands/`, `.claude/hooks/`, `.claude/settings.json`, `.claude/apm-hooks.json`, `.github/prompts/`, `.github/hooks/` | `apm install` で生成 (APM プラグイン展開先) | ❌ 追跡しない |

> **Spec Kit 採用リポジトリの上書き**: Spec Kit 採用リポジトリの `.claude/skills/` は混在ディレクトリで、Spec Kit スキル（`speckit-*`）は **追跡する**が、上表が指す APM 展開スキル（superpowers 等）は従来どおり追跡しない。詳細は speckit-workflow の「ファイル管理（Spec Kit 固有）」を参照。

## ローカルでの作業

`.apm/instructions/` または `apm.yml` を編集後、ローカルで以下を実行することで生成物が更新される (任意)。clone した直後と、`main` を取り込んで指示が変わったときも同じ。

```bash
mise run apm-sync
```

このタスクは次の 3 つを順に実行する。

1. `apm install`: 全プリミティブを再デプロイし (`.github/instructions/`, `.claude/rules/`, `.mcp.json`, `.codex/config.toml`)、`apm.lock.yaml` を更新する。
2. `apm compile`: `CLAUDE.md` / `AGENTS.md` を更新する。
3. `apm install`: `AGENTS.md` に入った指示のコピーを `.claude/rules/` と `apm.lock.yaml` から外す。省くと、指示が二重に読み込まれ、`apm.lock.yaml` に差分が出る。

生成日時だけが変わった `apm.lock.yaml` は元に戻すため、差分が残るのは内容が変わったときだけになる。

生成物のうち `apm.lock.yaml` と `.github/instructions/{pr-review,language}.instructions.md` (クラウド Copilot 経路確保のための base 由来例外) は追跡対象としてコミットする。それ以外の生成物 (`.github/instructions/` の他ファイル・`CLAUDE.md` / `AGENTS.md` / `.claude/rules/` など) は `.gitignore` 対象のためコミットには含まれない。

PR テンプレート・`release.yml`・Copilot 向けスタブ・上記のタスク (`.config/mise/conf.d/apm-config.toml`)・`.gitignore` の APM 部分は apm では直接配信できない。ひな形は base の `common-files` スキルにあり、apm-config の同期ワークフローが更新 PR で各リポジトリへ写す。写した先を直接編集しても、次の同期で上書きされる。`.gitignore` は `# >>> apm-config` から `# <<< apm-config` までが対象で、リポジトリ固有の行はその外に書く。

MCP サーバーの追加・運用手順は mcp-servers ルールを、APM プラグイン (Skills / commands 等) の追加・運用手順は apm-plugins ルールを参照。

## GitHub Copilot Code Review への指示伝達

GitHub Copilot Code Review エージェントは、リポジトリにコミットされた `AGENTS.md`、`.github/copilot-instructions.md`、`.github/instructions/*.instructions.md` を読む。`AGENTS.md` は生成物で追跡しないため、クラウドのレビューには届かない。

共通指示 (pr-review / language) を apm-config/base へ移したため、その生成物 `.github/instructions/pr-review.instructions.md` / `language.instructions.md` のみ追跡対象にしてクラウド経路へ届ける (第三者依存や重複生成物は追跡しない。`.gitignore` 参照)。あわせて `.github/copilot-instructions.md` をスタブとして配置し、生成済みの `.github/instructions/pr-review.instructions.md` を参照する形式で Copilot Code Review に指示の所在を伝える。

参考:

- <https://docs.github.com/copilot/how-tos/configure-custom-instructions/add-repository-instructions>
- <https://github.com/orgs/community/discussions/174058>
