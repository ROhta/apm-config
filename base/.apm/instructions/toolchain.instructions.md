---
description: mise によるツール（node / pnpm / terraform / apm 等）の導入とバージョン管理の共通ルール
applyTo: "**/{mise.toml,mise.lock,package.json,pnpm-lock.yaml,pnpm-workspace.yaml,.github/workflows/*.yml,.github/workflows/*.yaml}"
---

# ツールのバージョン管理 (mise)

対象は `mise.toml` を持つリポジトリ。

## 基準は mise.toml

- ツールのバージョンは `mise.toml` を唯一の基準 (SSoT) とする。README、指示、ワークフローに具体的なバージョンを複写しない。
- バージョンを上げるときは `mise.toml` を編集し、`mise install` を実行する。`mise.lock` も同じコミットに含める。
- `mise.lock` にプラットフォーム別の URL とチェックサムが残っていることを、更新の前後で比べる。`mise install` だけでは消えることがある。消えた場合は `mise lock <tool> -p <platforms>` で作り直す。
- Vercel や Terraform Cloud のように mise が届かない環境は、バージョンを別に持つ。対象と合わせ方は各リポジトリの setup 系 instructions に書く。

## ローカル環境

1. [mise](https://mise.jdx.dev/) を導入する。
2. リポジトリで `mise trust && mise install` を実行する。
3. シェルで mise を有効化する（`mise activate`。[公式手順](https://mise.jdx.dev/getting-started.html)）。有効化しない場合は `mise exec -- <cmd>` で実行する。
4. Node.js のリポジトリでは `pnpm install --frozen-lockfile` を実行する。

Linux では、pnpm のバイナリが `libatomic.so.1` を必要とする。なければ `libatomic1` を導入する（例: `sudo apt-get install -y libatomic1`）。GitHub Actions の `ubuntu-latest` には入っている。

AI エージェント設定の再生成（`apm install` / `apm compile`）は apm-workflow ルールに従う。

## CI

- node / pnpm の導入とキャッシュには、共通アクション `ROhta/apm-config/.github/actions/setup-node-pnpm` を使う。参照はコミット SHA で固定する。
- mise 本体の版は共通アクションが固定する。直接 `jdx/mise-action` を使う場合も `version` を指定する。
- CI で使わないツール（apm、terraform 等）は導入しない。
