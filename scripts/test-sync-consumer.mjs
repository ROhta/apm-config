// 実行: node --test scripts/test-sync-consumer.mjs
import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {dirname, join} from "node:path"
import {after, beforeEach, test} from "node:test"
import {gitignoreBlock, lockedPackages, mergeGitignore, sync} from "./sync-consumer.mjs"

const root = mkdtempSync(join(tmpdir(), "sync-consumer-"))
after(() => rmSync(root, {recursive: true, force: true}))

const git = (cwd, ...args) =>
	execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
		cwd,
		encoding: "utf8",
	}).trim()
const put = (dir, file, content) => {
	mkdirSync(dirname(join(dir, file)), {recursive: true})
	writeFileSync(join(dir, file), content)
}
const commit = (dir) => {
	git(dir, "add", "-A")
	git(dir, "commit", "-qm", "x")
	return git(dir, "rev-parse", "HEAD")
}

const BLOCK = "# >>> apm-config: 説明\n# 生成物\napm_modules/\n.claude/skills/\n# <<< apm-config\n"
const templates = "base/.apm/skills/common-files/templates"
const lock = (sha) =>
	`dependencies:\n- repo_url: rohta/apm-config\n  resolved_commit: ${sha}\n  virtual_path: base\n- repo_url: obra/superpowers\n  resolved_commit: ${"9".repeat(40)}\n  virtual_path: skills\n`

let source
let consumer
let calls
let count = 0
beforeEach(() => {
	count += 1
	source = join(root, `source-${count}`)
	consumer = join(root, `consumer-${count}`)
	calls = join(root, `calls-${count}`)
	for (const dir of [source, consumer]) {
		mkdirSync(dir)
		git(dir, "init", "-q")
	}
	writeFileSync(calls, "")
	// apm と mise は呼び出しだけを記録する
	const bin = join(root, `bin-${count}`)
	for (const name of ["apm", "mise"]) {
		put(bin, name, `#!/bin/sh\necho "${name} $* @$(basename "$PWD")" >> "${calls}"\n`)
		execFileSync("chmod", ["+x", join(bin, name)])
	}
	process.env["PATH"] = `${bin}:${process.env["PATH"]}`
	for (const name of ["PULL_REQUEST_TEMPLATE.md", "release.yml", "copilot-instructions.md"]) {
		put(source, `${templates}/${name}`, `${name}\n`)
	}
	put(source, `${templates}/mise-apm.toml`, "[tasks.apm-sync]\n")
	put(source, `${templates}/gitignore-apm.txt`, BLOCK)
	put(source, ".github/actions/setup/action.yml", "v1")
	put(source, ".github/workflows/reusable-stale.yml", "v1")
	put(source, "packages/toolchain-config/vite.js", "v1")
})

const setupConsumer = (sha) => {
	put(consumer, "apm.yml", "dependencies:\n  apm:\n    - ROhta/apm-config/base#main\n")
	put(consumer, "apm.lock.yaml", lock(sha))
	put(
		consumer,
		".github/workflows/ci.yml",
		`a: ROhta/apm-config/.github/actions/setup@${sha}\nb: ROhta/apm-config/.github/workflows/reusable-stale.yml@${sha}\n`,
	)
	put(consumer, "app/package.json", `{"d": "github:ROhta/apm-config#${sha}&path:/packages/toolchain-config"}\n`)
	commit(consumer)
}
const read = (file) => readFileSync(join(consumer, file), "utf8")

test("中身が変わった参照だけを進め、変わっていないロックは作り直さない", () => {
	const old = commit(source)
	setupConsumer(old)
	put(source, ".github/actions/setup/action.yml", "v2")
	const head = commit(source)

	sync(source, consumer)

	assert.equal(
		read(".github/workflows/ci.yml"),
		`a: ROhta/apm-config/.github/actions/setup@${head}\nb: ROhta/apm-config/.github/workflows/reusable-stale.yml@${old}\n`,
	)
	assert.equal(readFileSync(calls, "utf8"), "")
})

test("共通設定のパッケージが変わると、package.json の参照と pnpm のロックを更新する", () => {
	const old = commit(source)
	setupConsumer(old)
	put(source, "packages/toolchain-config/vite.js", "v2")
	const head = commit(source)

	sync(source, consumer)

	assert.match(read("app/package.json"), new RegExp(`#${head}&path:/packages/toolchain-config"`))
	assert.equal(readFileSync(calls, "utf8"), "mise exec node pnpm -- pnpm install --lockfile-only --ignore-scripts @app\n")
})

test("指示が変わると apm のロックを更新する", () => {
	const old = commit(source)
	setupConsumer(old)
	put(source, "base/.apm/instructions/a.md", "new")
	commit(source)

	sync(source, consumer)

	assert.match(readFileSync(calls, "utf8"), /^apm update --yes @consumer-\d+\napm compile @consumer-\d+\napm install --no-frozen @consumer-\d+\n$/)
})

test("SHA で固定した apm.yml の参照も進める", () => {
	const old = commit(source)
	setupConsumer(old)
	put(consumer, "apm.yml", `    - ROhta/apm-config/base#${old}\n`)
	put(source, "base/.apm/instructions/a.md", "new")
	const head = commit(source)

	sync(source, consumer)

	assert.equal(read("apm.yml"), `    - ROhta/apm-config/base#${head}\n`)
})

test("main の履歴にない SHA への参照は、中身が同じでも進める", () => {
	const head = commit(source)
	setupConsumer(head)
	put(consumer, ".github/workflows/ci.yml", `a: ROhta/apm-config/.github/actions/setup@${"a".repeat(40)}\n`)

	sync(source, consumer)

	assert.equal(read(".github/workflows/ci.yml"), `a: ROhta/apm-config/.github/actions/setup@${head}\n`)
})

test("2 回目の同期では何も変わらない", () => {
	const head = commit(source)
	setupConsumer(head)
	sync(source, consumer)
	commit(consumer)

	sync(source, consumer)

	assert.equal(git(consumer, "status", "--porcelain"), "")
	assert.equal(read(".github/release.yml"), "release.yml\n")
	assert.equal(read(".config/mise/conf.d/apm-config.toml"), "[tasks.apm-sync]\n")
})

test("ロックから apm-config を読み取れなければ失敗する", () => {
	setupConsumer(commit(source))
	put(consumer, "apm.lock.yaml", "dependencies: []\n")

	assert.throws(() => sync(source, consumer), /読み取れない/)
})

test(".gitignore の初回は、重複する行と説明を消して末尾に足す", () => {
	const current = "node_modules/\n\n# APM の依存関係\napm_modules/\n\n# 独自\n.semgrep/\n"
	assert.equal(mergeGitignore(current, BLOCK), `node_modules/\n\n# 独自\n.semgrep/\n\n${BLOCK}`)
})

test(".gitignore の 2 回目以降は、管理範囲だけを置き換える", () => {
	const current = `before\n${BLOCK.replace("apm_modules/", "old/")}after\n`
	assert.equal(mergeGitignore(current, BLOCK), `before\n${BLOCK}after\n`)
})

test("Spec Kit 採用リポジトリでは speckit のスキルを追跡対象に残す", () => {
	assert.match(gitignoreBlock(BLOCK, true), /^\.claude\/skills\/\*\n!\.claude\/skills\/speckit-\*\/$/m)
	assert.equal(gitignoreBlock(BLOCK, false), BLOCK)
})

test("apm.lock.yaml から apm-config だけを取り出す", () => {
	assert.deepEqual(lockedPackages(lock("b".repeat(40))), [{sha: "b".repeat(40), path: "base"}])
})
