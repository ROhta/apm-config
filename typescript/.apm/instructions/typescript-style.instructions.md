---
description: TypeScript 7 系を前提にした tsconfig の方針と記法
applyTo: "**/{tsconfig*.json,*.ts,*.tsx,*.mts,*.cts}"
---

# TypeScript の方針

## tsconfig

- `@rohta/toolchain-config/tsconfig.json` を継承する。中身は `@tsconfig/strictest` に、より厳しい値を足したもの。
- 既定値と同じ設定は書かない。緩める設定には理由をコメントで残す。
- `target` は ES2025。`lib` は本番の実行環境が対応する範囲に絞る。

## 記法

新しい記法は、**そのリポジトリのすべての実行環境（本番の Node.js・対応ブラウザ）が対応している場合だけ**使う。対応していれば、古い記法を残さない。

| 使う | 使わない |
| --- | --- |
| 配列の `toSorted` / `toSpliced` | コピーしてからの `sort` / `splice` |
| 推論される型述語 | 推論で足りる手書きの `x is T` |
| `using` / `await using` | 後始末だけの `try/finally` |
| `import.meta.dirname` | `fileURLToPath` による `__dirname` の再現 |
| `replaceAll` | 固定文字列への `replace(/…/g)` |

- `any` と、不要な型アサーション・非 null アサーションを使わない。
- enum・namespace・パラメータプロパティは使わない（`erasableSyntaxOnly`）。
