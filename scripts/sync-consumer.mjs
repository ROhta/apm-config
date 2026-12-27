#!/usr/bin/env node
// apm-config の内容を、利用側リポジトリの作業ツリーへ反映する。コミットと PR の作成は呼び出し側が行う。
// 共通ファイルのひな形を写し、SHA で固定した参照は中身が変わったときだけ HEAD へ進める（PATH に apm と mise が必要）。
import {execFileSync, spawnSync} from "node:child_process"
import {existsSync, mkdirSync, readFileSync, writeFileSync} from "node:fs"
import {dirname, join, resolve} from "node:path"


const git = (cwd, ...args) => execFileSync("git", args, {cwd, encoding: "utf8"}).trim()
const gitSucceeds = (cwd, ...args) => spawnSync("git", args, {cwd, stdio: "ignore"}).status === 0
const run = (cwd, command, ...args) => execFileSync(command, args, {cwd, stdio: "inherit"})

/** 参照先のコミットが main の履歴にないか、HEAD までに path の中身が変わっていれば true */
export const isOutdated = (source, sha, path) =>
	!gitSucceeds(source, "merge-base", "--is-ancestor", sha, "HEAD") ||
	!gitSucceeds(source, "diff", "--quiet", sha, "HEAD", "--", path)

/** .gitignore の管理範囲を block に置き換える。初回は、block と重複する行とその説明コメントを消してから末尾に足す */
export const mergeGitignore = (current, block) => {
	const managed = /^# >>> apm-config[\s\S]*?^# <<< apm-config$/m
	if (managed.test(current)) return current.replace(managed, () => block.trimEnd())

	const duplicated = new Set(block.split("\n").filter((line) => line && !line.startsWith("#")))
	const kept = []
	for (const line of current.split("\n")) {
		if (!duplicated.has(line.trim())) {
			kept.push(line)
			continue
		}
		while (kept.at(-1)?.startsWith("#")) kept.pop()
	}
	const rest = kept.join("\n").replaceAll(/\n{3,}/g, "\n\n").trim()
	return `${rest ? `${rest}\n\n` : ""}${block.trimEnd()}\n`
}

/** Spec Kit のスキルは追跡対象なので、.claude/skills/ のうち APM の展開分だけを無視する */
export const gitignoreBlock = (template, usesSpeckit) =>
	usesSpeckit ? template.replace(/^\.claude\/skills\/$/m, ".claude/skills/*\n!.claude/skills/speckit-*/") : template

export const lockedPackages = (lock) =>
	lock
		.split(/^- (?=repo_url:)/m)
		.filter((entry) => /^repo_url: rohta\/apm-config$/im.test(entry))
		.map((entry) => ({
			sha: entry.match(/^ {2}resolved_commit: (\S+)$/m)?.[1],
			path: entry.match(/^ {2}virtual_path: (\S+)$/m)?.[1],
		}))

export const sync = (source, consumer) => {
	const head = git(source, "rev-parse", "HEAD")
	const read = (file) => readFileSync(join(consumer, file), "utf8")
	const write = (file, content) => {
		if (existsSync(join(consumer, file)) && read(file) === content) return false
		mkdirSync(dirname(join(consumer, file)), {recursive: true})
		writeFileSync(join(consumer, file), content)
		console.log(`更新: ${file}`)
		return true
	}
	const template = (name) => readFileSync(join(source, "base/.apm/skills/common-files/templates", name), "utf8")
	const tracked = (...patterns) => git(consumer, "ls-files", "--", ...patterns).split("\n").filter(Boolean)
	const bump = (file, pattern) =>
		write(
			file,
			read(file).replaceAll(pattern, (ref, ...rest) => {
				const {path, sha} = rest.at(-1)
				return isOutdated(source, sha, path) ? ref.replace(sha, head) : ref
			}),
		)

	for (const name of ["PULL_REQUEST_TEMPLATE.md", "release.yml", "copilot-instructions.md"]) {
		write(`.github/${name}`, template(name))
	}
	write(".config/mise/conf.d/apm-config.toml", template("mise-apm.toml"))
	const usesSpeckit = /^\s*- ROhta\/apm-config\/speckit\b/im.test(read("apm.yml"))
	write(
		".gitignore",
		mergeGitignore(
			existsSync(join(consumer, ".gitignore")) ? read(".gitignore") : "",
			gitignoreBlock(template("gitignore-apm.txt"), usesSpeckit),
		),
	)

	for (const file of tracked(".github/workflows/*.yml", ".github/workflows/*.yaml")) {
		bump(file, /ROhta\/apm-config\/(?<path>[^@\s]+)@(?<sha>[0-9a-f]{40})/gi)
	}

	const manifestChanged = bump("apm.yml", /ROhta\/apm-config\/(?<path>[^#\s]+)#(?<sha>[0-9a-f]{40})/gi)
	const packages = lockedPackages(read("apm.lock.yaml"))
	if (packages.length === 0 || packages.some(({sha, path}) => !sha || !path)) {
		throw new Error("apm.lock.yaml から apm-config の解決済み SHA を読み取れない")
	}
	if (manifestChanged || packages.some(({sha, path}) => isOutdated(source, sha, path))) {
		run(consumer, "apm", "update", "--yes")
		// AGENTS.md にまとめた指示は、compile の後の install でロックの配信先から外れる。省くと手元で作ったロックと食い違う
		run(consumer, "apm", "compile")
		// CI では install がロックを書き換えない設定（--frozen）になるため、明示的に外す
		run(consumer, "apm", "install", "--no-frozen")
	}

	for (const file of tracked("package.json", "**/package.json")) {
		if (bump(file, /github:ROhta\/apm-config#(?<sha>[0-9a-f]{40})&path:\/(?<path>[^"]+)/gi)) {
			// pnpm の版は package.json の場所で決まる。ルートの mise.toml に pnpm がないリポジトリもある
			const install = ["pnpm", "install", "--lockfile-only", "--ignore-scripts"]
			run(join(consumer, dirname(file)), "mise", "exec", "node", "pnpm", "--", ...install)
		}
	}
}

// 利用側が Node を入れていないとランナーの古い Node で動き、import.meta.main が無いことがある
if (import.meta.main ?? process.argv[1] === import.meta.filename) {
	const consumer = process.argv[2]
	if (!consumer) throw new Error("使い方: node scripts/sync-consumer.mjs <利用側のディレクトリ>")
	sync(resolve(import.meta.dirname, ".."), resolve(consumer))
}
