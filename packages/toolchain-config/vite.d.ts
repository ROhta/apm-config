export declare const lint: {
	plugins: ("oxc" | "typescript" | "unicorn")[]
	categories: {correctness: "error"}
	env: {builtin: true}
	ignorePatterns: string[]
	rules: Record<string, "error">
	options: {typeAware: true; typeCheck: true}
	jsPlugins: {name: string; specifier: string}[]
}

export declare const fmt: {
	printWidth: number
	tabWidth: number
	useTabs: boolean
	semi: boolean
	singleQuote: boolean
	quoteProps: "as-needed"
	trailingComma: "all"
	bracketSpacing: boolean
	bracketSameLine: boolean
	arrowParens: "avoid"
	proseWrap: "always"
	endOfLine: "lf"
	sortPackageJson: boolean
	ignorePatterns: string[]
}

export declare const staged: Record<string, string | string[]>
