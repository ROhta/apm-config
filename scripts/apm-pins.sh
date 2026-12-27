#!/usr/bin/env bash
# mcp-toolkit/apm.yml の MCP pin 更新と PR 本文生成。superpowers の pin は Dependabot が更新するため扱わない
# （当初の設計: docs/superpowers/specs/2026-07-05-apm-deps-auto-update-design.md）
set -euo pipefail

MCP_FILE="${APM_MCP_FILE:-mcp-toolkit/apm.yml}"

# anchors (ERE)
CONTEXT7_RE='@upstash/context7-mcp@[0-9]+\.[0-9]+\.[0-9]+'
SERENA_RE='github\.com/oraios/serena@[0-9a-f]{40}'
CHROME_RE='chrome-devtools-mcp@[0-9]+\.[0-9]+\.[0-9]+'

die(){ echo "ERROR: $*" >&2; exit 3; }
# 0 マッチ時の grep exit 1 を吸収する
count(){ { grep -oE "$1" "$2" 2>/dev/null || true; } | wc -l | tr -d ' '; }

resolve_context7(){
  if [ -n "${APM_PINS_CONTEXT7_VERSION:-}" ]; then echo "$APM_PINS_CONTEXT7_VERSION"; return; fi
  npm view @upstash/context7-mcp version 2>/dev/null || true
}
resolve_chrome(){
  if [ -n "${APM_PINS_CHROME_VERSION:-}" ]; then echo "$APM_PINS_CHROME_VERSION"; return; fi
  npm view chrome-devtools-mcp version 2>/dev/null || true
}
resolve_serena(){
  if [ -n "${APM_PINS_SERENA_SHA:-}" ]; then echo "$APM_PINS_SERENA_SHA"; return; fi
  local tag; tag="$(gh api repos/oraios/serena/releases/latest --jq .tag_name 2>/dev/null || true)"
  [ -z "$tag" ] && return
  gh api "repos/oraios/serena/commits/$tag" --jq .sha 2>/dev/null || true
}

cmd_update(){
  local dry=0; [ "${1:-}" = "--dry-run" ] && dry=1

  # fail-fast(1): 各 anchor はちょうど 1 回マッチすること
  [ "$(count "$CHROME_RE" "$MCP_FILE")" = "1" ] || die "chrome-devtools anchor not found exactly once in $MCP_FILE"
  [ "$(count "$CONTEXT7_RE" "$MCP_FILE")" = "1" ] || die "context7 anchor not found exactly once in $MCP_FILE"
  [ "$(count "$SERENA_RE" "$MCP_FILE")" = "1" ] || die "serena anchor not found exactly once in $MCP_FILE"

  # fail-fast(2): 最新版の解決失敗は silent skip せず非ゼロ終了
  local ch c7 sr
  ch="$(resolve_chrome)"; [ -n "$ch" ] || die "failed to resolve chrome-devtools version (npm view)"
  c7="$(resolve_context7)"; [ -n "$c7" ] || die "failed to resolve context7 version (npm view)"
  sr="$(resolve_serena)"; [ -n "$sr" ] || die "failed to resolve serena sha (gh api)"

  # fail-fast(3): 解決値の形式検証（不正値で apm.yml を汚さない）
  printf '%s' "$ch" | grep -qE '^[0-9]+\.[0-9]+\.[0-9]+$' || die "resolved chrome-devtools version has unexpected format: $ch"
  printf '%s' "$c7" | grep -qE '^[0-9]+\.[0-9]+\.[0-9]+$' || die "resolved context7 version has unexpected format: $c7"
  printf '%s' "$sr" | grep -qE '^[0-9a-f]{40}$' || die "resolved serena sha has unexpected format: $sr"

  local mcp_work
  mcp_work="$(mktemp)"; cp "$MCP_FILE" "$mcp_work"

  perl -i -pe 's{(chrome-devtools-mcp\@)[0-9]+\.[0-9]+\.[0-9]+}{${1}'"$ch"'}g' "$mcp_work"
  perl -i -pe 's{(\@upstash/context7-mcp\@)[0-9]+\.[0-9]+\.[0-9]+}{${1}'"$c7"'}g' "$mcp_work"
  perl -i -pe 's{(github\.com/oraios/serena\@)[0-9a-f]{40}}{${1}'"$sr"'}g' "$mcp_work"

  if [ "$dry" = "1" ]; then
    diff -u "$MCP_FILE" "$mcp_work" || true
    rm -f "$mcp_work"
  else
    mv "$mcp_work" "$MCP_FILE"
  fi
}

# 指定ファイルから 3 pin を "key<TAB>value" で出力
_pins(){ # mcp-file
  local mf="$1"
  local c ct se
  # no-match / SIGPIPE で中断しないよう `|| true`（未検出は空文字）
  c="$(grep -oE "$CHROME_RE" "$mf" 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1 || true)"
  ct="$(grep -oE "$CONTEXT7_RE" "$mf" 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1 || true)"
  se="$(grep -oE "$SERENA_RE" "$mf" 2>/dev/null | grep -oE '[0-9a-f]{40}' | head -1 || true)"
  printf 'chrome-devtools\t%s\ncontext7\t%s\nserena\t%s\n' "$c" "$ct" "$se"
}
_short(){ if printf '%s' "$1" | grep -qE '^[0-9a-f]{40}$'; then printf '%.7s' "$1"; else printf '%s' "$1"; fi; }

cmd_render_body(){
  local before_file="$1"
  local before after key ov nv rows=""
  before="$(_pins "$before_file")"
  after="$(_pins "$MCP_FILE")"
  while IFS=$'\t' read -r key ov; do
    nv="$(echo "$after" | awk -F'\t' -v k="$key" '$1==k{print $2}')"
    if [ "$ov" != "$nv" ]; then
      rows="$rows| $key | \`$(_short "$ov")\` | \`$(_short "$nv")\` |
"
    fi
  done <<<"$before"
  if [ -z "$rows" ]; then echo "MCP の pin の更新はありません。"; return; fi
  printf '## MCP の pin 更新\n\n| 依存 | 変更前 | 変更後 |\n| --- | --- | --- |\n%s' "$rows"
}

case "${1:-}" in
  update) shift; cmd_update "$@";;
  render-body) shift; cmd_render_body "$@";;
  *) die "usage: apm-pins.sh update [--dry-run] | render-body <before-file>";;
esac
