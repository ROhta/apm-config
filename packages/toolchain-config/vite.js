// vite.config.ts から読み込む共通設定。node_modules 内の TypeScript は Node が読めないため JS と型定義に分けている。

/** Oxlint の土台。リポジトリ固有の env / rules / overrides は利用側で足す。 */
export const lint = {
	plugins: ["oxc", "typescript", "unicorn"],
	categories: {correctness: "error"},
	env: {builtin: true},
	// node_modules と APM の生成物
	ignorePatterns: ["node_modules/**", "apm_modules/**", ".agents/**", ".claude/**", ".codex/**", ".github/**", ".remember/**"],
	rules: {
		// ESLint / typescript-eslint の recommended 相当のうち、correctness カテゴリに含まれないもの
		"no-case-declarations": "error",
		"no-empty": "error",
		"no-fallthrough": "error",
		"no-prototype-builtins": "error",
		"no-regex-spaces": "error",
		"no-var": "error",
		"prefer-const": "error",
		"prefer-rest-params": "error",
		"prefer-spread": "error",
		"preserve-caught-error": "error",
		"typescript/ban-ts-comment": "error",
		"typescript/no-empty-object-type": "error",
		"typescript/no-explicit-any": "error",
		"typescript/no-namespace": "error",
		"typescript/no-require-imports": "error",
		"typescript/no-unnecessary-type-constraint": "error",
		"typescript/no-unsafe-function-type": "error",
		"vite-plus/prefer-vite-plus-imports": "error",
	},
	options: {typeAware: true, typeCheck: true},
	jsPlugins: [{name: "vite-plus", specifier: "vite-plus/oxlint-plugin"}],
}

/** Oxfmt の設定。 */
export const fmt = {
	printWidth: 320, // Oxfmt の上限
	tabWidth: 2,
	useTabs: true,
	semi: false,
	singleQuote: false,
	quoteProps: "as-needed",
	trailingComma: "all",
	bracketSpacing: false,
	bracketSameLine: false,
	arrowParens: "avoid",
	proseWrap: "always",
	endOfLine: "lf",
	sortPackageJson: false,
	// apm.lock.yaml と AGENTS.md / CLAUDE.md は apm が書式を決める
	ignorePatterns: ["node_modules/", "apm_modules/", ".agents/", ".claude/", ".codex/", ".remember/", "**/AGENTS.md", "**/CLAUDE.md", "LICENSE", "pnpm-lock.yaml", "apm.lock.yaml"],
}

/** コミット時に vp staged が実行する処理。 */
export const staged = {
	"*.{ts,tsx,mjs,cjs}": ["vp lint --fix", "vp fmt"],
	"*.{html,css,json,md,yml,yaml}": "vp fmt",
}
