#!/usr/bin/env bash
# mcp-toolkit/apm.yml の MCP pin 更新と PR 本文生成。superpowers の pin は Dependabot が更新する。
set -euo pipefail

MCP_FILE="${APM_MCP_FILE:-mcp-toolkit/apm.yml}"
SEMVER='[0-9]+\.[0-9]+\.[0-9]+'
SHA='[0-9a-f]{40}'
# 名前、版の直前の文字列、版の形
PINS="chrome-devtools chrome-devtools-mcp@ $SEMVER
context7 @upstash/context7-mcp@ $SEMVER
serena github.com/oraios/serena@ $SHA"

die(){ echo "ERROR: $*" >&2; exit 3; }
versions(){ # file prefix format
  { grep -oE "$2$3" "$1" || true; } | sed 's/.*@//'
}

latest(){
  case "$1" in
    chrome-devtools) echo "${APM_PINS_CHROME_VERSION:-$(npm view chrome-devtools-mcp version)}";;
    context7) echo "${APM_PINS_CONTEXT7_VERSION:-$(npm view @upstash/context7-mcp version)}";;
    serena) echo "${APM_PINS_SERENA_SHA:-$(gh api "repos/oraios/serena/commits/$(gh api repos/oraios/serena/releases/latest --jq .tag_name)" --jq .sha)}";;
  esac
}

cmd_update(){
  local name prefix format version
  work="$(mktemp)"; trap 'rm -f "$work"' EXIT
  cat "$MCP_FILE" > "$work"
  while read -r name prefix format; do
    [ "$(versions "$MCP_FILE" "$prefix" "$format" | wc -l)" -eq 1 ] || die "$name anchor not found exactly once in $MCP_FILE"
    version="$(latest "$name" </dev/null)"
    [[ "$version" =~ ^$format$ ]] || die "failed to resolve $name: '$version'"
    PREFIX="$prefix" FORMAT="$format" VERSION="$version" perl -i -pe 's{\Q$ENV{PREFIX}\E\K$ENV{FORMAT}}{$ENV{VERSION}}' "$work"
  done <<<"$PINS"

  if [ "${1:-}" = "--dry-run" ]; then diff -u "$MCP_FILE" "$work" || true; else cat "$work" > "$MCP_FILE"; fi
}

cmd_render_body(){ # before-file
  local name prefix format old new rows=""
  while read -r name prefix format; do
    old="$(versions "$1" "$prefix" "$format")"
    new="$(versions "$MCP_FILE" "$prefix" "$format")"
    [ "$old" = "$new" ] && continue
    [ "$format" = "$SHA" ] && old="${old:0:7}" new="${new:0:7}"
    rows+="| $name | \`$old\` | \`$new\` |"$'\n'
  done <<<"$PINS"
  if [ -z "$rows" ]; then echo "MCP の pin の更新はありません。"; return; fi
  printf '## MCP の pin 更新\n\n| 依存 | 変更前 | 変更後 |\n| --- | --- | --- |\n%s' "$rows"
}

case "${1:-}" in
  update) cmd_update "${2:-}";;
  render-body) cmd_render_body "$2";;
  *) die "usage: apm-pins.sh update [--dry-run] | render-body <before-file>";;
esac
