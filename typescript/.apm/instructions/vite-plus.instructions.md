---
description: Vite+ による lint・整形・テストと、共通設定パッケージの使い方
applyTo: "**/{package.json,pnpm-workspace.yaml,vite.config.*,tsconfig*.json,*.ts,*.tsx,*.mts,*.cts}"
---

# Vite+ (lint・整形・テスト)

- Vite+ (`vp`) に一本化する。Lint は Oxlint、整形は Oxfmt、テストは Vitest を使う。ESLint・Prettier・husky・lint-staged は導入しない。
- 整形・lint・型チェックの総合確認は `pnpm check` (`vp check`)。コミット前と CI で同じコマンドを使う。
- コミット時は `.vite-hooks/pre-commit` の `vp staged` が動く。`prepare` の `vp config` で有効になる。
- 設定は `vite.config.ts` に集約し、ツールごとの設定ファイルを増やさない。ビルド方法はリポジトリごとの指示に従う。
- typescript-eslint は TypeScript 7 に対応していないため使わない。

## 共通設定

整形・lint の土台と tsconfig の共通値は、apm-config の `packages/toolchain-config` を基準とする。値を変えたい場合は、まず全リポジトリに当てはまるかを考え、当てはまるなら apm-config を直す。

```ts
import {fmt, lint, staged} from "@rohta/toolchain-config/vite"
import {defineConfig} from "vite-plus"

export default defineConfig({
	lint: {...lint, ignorePatterns: [...lint.ignorePatterns, "dist/**"]},
	fmt: {...fmt, ignorePatterns: [...fmt.ignorePatterns, "dist/"]},
	staged,
})
```

- `rules` や `env` を足すときは `{...lint.rules, 追加分}` の形で、共通の値を残す。
- APM の生成物は共通の `ignorePatterns` に入っている。テストは `include` で自前のテストに絞る。
