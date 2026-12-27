# apm-config

ROhta の各リポジトリに対するプラットフォームエンジニアリングを担い、開発のゴールデンパス（推奨する標準の進め方）を提供するリポジトリ。
AI エージェント向けの指示と MCP サーバー、lint・型の設定、CI、共通ファイルのひな形をここで一元管理し、各リポジトリ（consumer）へ配信する。

- 共通の指示や設定を変えたいときは、consumer ではなくここを直す。ここでの変更は consumer 全体の開発に影響する。
- 特定のリポジトリにしか当てはまらない指示や設定は、ここに置かず、そのリポジトリに書く。

AI エージェント向けのファイルは [APM](https://microsoft.github.io/apm/) で配信し、各 consumer は `apm.yml` の
`dependencies.apm` から、必要なサブパッケージだけをサブパス参照する。

## 構成（レイヤー別サブパッケージ）

1 リポジトリ内にレイヤーごとのサブパッケージを置き、各 consumer が必要な層だけ
取り込む。サブディレクトリは自前の `apm.yml` を持つ独立した APM パッケージ。

| サブパッケージ | 内容 | 主な利用先 |
| --- | --- | --- |
| `base/` | 言語ルール・PR レビュー観点、ブランチ/コミット/PR の規則、mise によるツール管理、APM 運用・プラグイン管理、開発/リリースフロー、ローカル開発ワークフロー・PR レビュー応答ループの共通 instructions と、superpowers・common-files スキル | 全リポジトリ |
| `mcp-toolkit/` | context7 / serena / deepwiki / chrome-devtools（すべて `dependencies.mcp` 直接定義）の pin を一元管理、MCP サーバー運用ルール instructions | MCP を使うリポジトリ |
| `speckit/` | Spec Kit 機能開発フローと Spec Kit × APM 連携の instructions | Spec Kit を使うリポジトリ |
| `typescript/` | Vite+（lint・整形・テスト）と、TypeScript の tsconfig・記法の方針の instructions | TypeScript を使うリポジトリ |

apm が配信するのは AI エージェント向けのファイルだけなので、それ以外の共通設定は次の場所に置き、別の仕組みで共有する。

| 場所 | 内容 | 共有の仕組み |
| --- | --- | --- |
| `packages/toolchain-config/` | 整形・lint・コミット時の処理の土台と tsconfig の共通値 | pnpm の Git 依存 |
| `.github/actions/` | node / pnpm の導入とキャッシュ、依存の脆弱性検査 | GitHub Actions の composite action |
| `.github/workflows/reusable-*.yml` | 放置 Issue / PR の整理、Dependabot の自動マージ | GitHub Actions の再利用ワークフロー |
| `base/.apm/skills/common-files/` | PR テンプレート、`release.yml`、Copilot 向けスタブ、mise の共通タスク、`.gitignore` の共通部分のひな形 | `sync-consumers.yml` が写す（下記「更新フロー」） |

## 配信先（consumer）

| リポジトリ | 使っているサブパッケージ |
| --- | --- |
| [bingo](https://github.com/ROhta/bingo) | base / typescript / mcp-toolkit |
| [bingo_next](https://github.com/ROhta/bingo_next) | base / typescript |
| [wine_record](https://github.com/ROhta/wine_record) | base / typescript / speckit |
| [bingo_mcp](https://github.com/ROhta/bingo_mcp) | base / typescript / mcp-toolkit |
| [company_analysis](https://github.com/ROhta/company_analysis) | base / mcp-toolkit |

同期の対象は `sync-consumers.yml` の `matrix` が基準。[managed_explanation](https://github.com/ROhta/managed_explanation) は共通の GitHub Actions だけを使い、同期の対象外。

## このリポジトリで作業するとき

ここにある指示は、配信するための原本。

- `base/`・`mcp-toolkit/`・`speckit/`・`typescript/` の `.apm/` にある指示とスキルは、consumer のエージェントに向けて書く。文中の「本リポジトリ」は、配信先の consumer を指す。
- apm-config 自身には apm を導入していないため、`AGENTS.md` や `CLAUDE.md` は生成されず、これらの指示も自動では読み込まれない。
- ここでの作業も、[使用言語](base/.apm/instructions/language.instructions.md)と[ブランチ・コミット・PR の規則](base/.apm/instructions/commit-pr.instructions.md)に従う。作業の前に読む。

`main` へマージすると、配信する内容の変更は consumer にすぐ届き始める。

- `base/`・`mcp-toolkit/`・`speckit/`・`typescript/`・`packages/`・共通の Actions・再利用ワークフロー・同期の仕組みを変えると、同期が動き、更新が必要な consumer に PR が作られる。README や `docs/` だけの変更では動かない。
- consumer の動作が変わるのは、その PR がマージされたとき。
- 指示は特定のリポジトリの事情を前提にせず、すべての配信先で成り立つように書く。

## consumer 側の使い方

`apm.yml` の `dependencies.apm` にサブパス参照を追加する。

```yaml
dependencies:
  apm:
    - ROhta/apm-config/base#main
    - ROhta/apm-config/mcp-toolkit#main   # MCP が必要なリポジトリのみ
    - ROhta/apm-config/typescript#main    # TypeScript のリポジトリのみ
  mcp:
    - # リポジトリ固有の MCP はここに個別記載（例: storybook）
```

その後 consumer 側で以下を実行する。

```bash
apm install   # 依存を apm_modules/ に取得し .github/instructions/・.claude/rules/・.claude/skills/・.agents/skills/・.mcp.json 等へ展開
apm compile   # AGENTS.md と、それを読み込む CLAUDE.md を生成
apm install   # AGENTS.md に入った指示のコピーを .claude/rules/ と apm.lock.yaml から外す（共通ファイルを写した後は mise run apm-sync で 3 つをまとめて実行できる）
```

- 参照は `#main` を推奨。`apm.lock.yaml`（consumer 側でコミット）が解決済み
  コミット SHA を固定するため、`apm update` を実行するまで内容は変わらない。
- 共通化した instructions は consumer ローカルの `.apm/instructions/` から削除する
  （ローカルの同名ファイルは依存より優先されるため、残すと共通化が効かない）。
- mcp-toolkit の MCP はすべて直接依存（depth 1）で auto-trust されるため、`--trust-transitive-mcp` は不要。
- mcp-toolkit を使う場合、ユーザーレベルに同名の MCP / プラグイン（context7 /
  serena / deepwiki / chrome-devtools）が残っていると MCP サーバーが二重起動する。
  プロジェクト側に一本化するならユーザーレベルのプラグイン・設定をアンインストール
  すること。

## 共通設定の使い方

### 整形・lint・tsconfig（`packages/toolchain-config`）

コミット SHA を指定して追加する。更新するときは、新しい SHA で同じコマンドを実行する。

```bash
pnpm add -D "@rohta/toolchain-config@github:ROhta/apm-config#<commit-sha>&path:/packages/toolchain-config"
```

```ts
// vite.config.ts
import {fmt, lint, staged} from "@rohta/toolchain-config/vite"
import {defineConfig} from "vite-plus"

export default defineConfig({
	lint: {...lint, ignorePatterns: [...lint.ignorePatterns, "dist/**"]},
	fmt: {...fmt, ignorePatterns: [...fmt.ignorePatterns, "dist/"]},
	staged,
})
```

`tsconfig.json` では `"extends": "@rohta/toolchain-config/tsconfig.json"` を指定する。`@tsconfig/strictest` はこのパッケージが読み込むため、consumer の依存から外してよい。

### GitHub Actions

参照はコミット SHA で固定する。

```yaml
steps:
  - uses: actions/checkout@<commit-sha>
  - uses: ROhta/apm-config/.github/actions/setup-node-pnpm@<commit-sha>
    with:
      # いずれも省略可。既定はリポジトリルート
      mise-directory: app
      working-directory: app
      cache-dependency-path: app/pnpm-lock.yaml
```

```yaml
on:
  schedule:
    - cron: "0 0 1 * *"
permissions:
  issues: write
  pull-requests: write
jobs:
  stale:
    uses: ROhta/apm-config/.github/workflows/reusable-stale.yml@<commit-sha>
```

`reusable-dependabot-merge.yml` は、呼び出すジョブに `contents: write` と `pull-requests: write` が必要。必須チェックのないリポジトリでは、検証ジョブを `needs` に指定する（ファイル冒頭のコメントを参照）。

## 更新フロー

上流依存 pin の追従は次の 2 つが自動化し、更新があれば PR を作る。通常は手動編集不要。

- **superpowers**（`base/`）: Dependabot の `apm` エコシステム（毎週金曜）。
- **chrome-devtools / serena / context7**（`mcp-toolkit/`）: `.github/workflows/apm-update.yml`
  （毎週月曜 + 手動）。Dependabot は MCP の定義を更新しないため、独自に追従する。

各パッケージの `version` は配信の解決に使われない。pin の更新だけなら据え置き、内容を変えるときに上げる。

apm-config の変更は `.github/workflows/sync-consumers.yml` が各 consumer へ届ける。`main` へのマージか手動実行で動き、
更新があるリポジトリに `chore/apm-config-sync` ブランチの PR を 1 つ作る（未マージの PR があれば更新する）。

- **指示・スキル・MCP**: `apm.lock.yaml`（SHA で固定している場合は `apm.yml` も）を更新する。
- **共通設定・Actions・再利用ワークフロー**: コミット SHA の参照を更新する。参照先の中身が変わったときだけ進める。
- **共通ファイルのひな形**: PR テンプレート・`release.yml`・Copilot 向けスタブ・mise の共通タスク（`apm-sync` と `check-versions`）は丸ごと上書きする。`.gitignore` は
  `# >>> apm-config` から `# <<< apm-config` までを置き換える。

書き込みには GitHub App（Contents・Pull requests・Workflows の書き込み権限）を使う。Client ID を変数 `SYNC_APP_CLIENT_ID`、
秘密鍵をシークレット `SYNC_APP_PRIVATE_KEY` に登録する。consumer を増やすときは、App をそのリポジトリへインストールし、
`sync-consumers.yml` の `matrix` に足す。スクリプトのテストは `node --test scripts/test-sync-consumer.mjs`。

手動で変更する場合は次の手順を使う。

1. 本リポジトリの `base/` や `mcp-toolkit/` を編集し、ブランチ + PR でマージ。
   - context7 / serena / chrome-devtools は `dependencies.mcp` のバージョン / コミット SHA を直接編集して pin を上げる。
2. マージすると、各 consumer に更新 PR が届く。急ぐ場合は consumer で `apm update --yes && mise run apm-sync` を
   実行し、`apm.lock.yaml` の差分をコミットする。

## apm 0.35 以前から 1 系へ上げる

0.35 は 1 系が書く `apm.lock.yaml`（v4）を読めない。`mise.toml` と `apm.lock.yaml` を同じ PR で更新し、
使っている端末もすべて上げる。ロックファイルは新しく clone した場所で作る。

インストール済みの作業ツリーには superpowers の古いフックが残る。次を消してから `apm install` をやり直す。

```bash
rm -rf .claude/hooks/superpowers .codex/hooks/superpowers \
  .github/hooks/scripts/superpowers .github/hooks/superpowers-hooks.json
```

## superpowers の参照方法

`obra/superpowers/skills` を参照し、スキルだけを配信する。リポジトリ全体を参照すると、同梱の
`hooks/hooks-cursor.json` が apm 0.36 以降で Codex 向けの配信エラーになり、`apm install` 全体が失敗する。
セッション開始時のフックは配信されないため、代わりに base の local-dev-workflow が
`using-superpowers` を読むよう指示する。

## pin ポリシー（mcp-toolkit）

共通開発ツールの MCP はリポジトリ間で不揃いになりやすいため、本リポジトリで一元 pin する。
MCP サーバー本体のバージョンまで固定するため、原則 `dependencies.mcp` に直接定義する。

| MCP | 定義方法 | 配布先 | pin 範囲 |
| --- | --- | --- | --- |
| context7 | `dependencies.mcp`（stdio: `npx -y @upstash/context7-mcp@x.y.z`） | claude / codex / copilot | ✓ 本体まで pin |
| serena | `dependencies.mcp`（stdio: `uvx --from git+.../serena@<sha>`） | claude / codex / copilot | ✓ 本体まで pin |
| deepwiki | `dependencies.mcp`（remote http: `https://mcp.deepwiki.com/mcp`） | claude / codex / copilot | ─（ホスト型サービス。pin 対象なし） |
| chrome-devtools | `dependencies.mcp`（stdio: `npx -y chrome-devtools-mcp@x.y.z`） | claude / codex / copilot | ✓ 本体まで pin |

補足:

- **semgrep は配布しない。** 上流 MCP が Claude Code 専用 hooks に依存するため。必要なリポジトリが個別導入する。
- **deepwiki は streamable-http（`/mcp`）を使う。** codex アダプタが SSE を受理しないため。
- **chrome-devtools は上流プラグインを参照せず MCP だけを定義する。** 上流が Agent Plugins 形式で、apm は
  その MCP を Claude / Codex に展開しないため（1.0.2 で確認）。上流プラグイン同梱のスキルは配布しない。
