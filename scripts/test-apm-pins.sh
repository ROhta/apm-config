#!/usr/bin/env bash
set -euo pipefail
SCRIPT="$(cd "$(dirname "$0")" && pwd)/apm-pins.sh"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
pass=0; fail=0
ok(){ echo "ok - $1"; pass=$((pass+1)); }
ng(){ echo "NOT OK - $1"; fail=$((fail+1)); }

make_mcp(){ cat > "$1" <<'YAML'
name: apm-config-mcp-toolkit
version: 1.2.0
dependencies:
  mcp:
    - name: chrome-devtools
      command: npx
      args:
        - -y
        - "chrome-devtools-mcp@1.6.0"
    - name: context7
      command: npx
      args:
        - -y
        - "@upstash/context7-mcp@3.2.0"
    - name: serena
      command: uvx
      args:
        - --from
        - git+https://github.com/oraios/serena@acee002dc498e5f4c368eb9d45ab67e480d77832
        - serena
        - start-mcp-server
YAML
}
SHA_OLD=acee002dc498e5f4c368eb9d45ab67e480d77832
SHA_NEW=1111111111111111111111111111111111111111

# 解決値をすべて注入して update を実行する（ネットワーク不要）。第 2 引数以降は update の引数
run_update(){ # mcp-file [args...]
  local file="$1"; shift
  APM_MCP_FILE="$file" APM_PINS_CHROME_VERSION="${CHROME:-7.7.7}" \
    APM_PINS_CONTEXT7_VERSION="${CONTEXT7:-9.9.9}" APM_PINS_SERENA_SHA="${SERENA:-$SHA_NEW}" \
    "$SCRIPT" update "$@"
}
# 失敗し、かつファイルを書き換えないことを確認する
expect_reject(){ # label mcp-file
  local before; before="$(cat "$2")"
  if run_update "$2" >/dev/null 2>&1; then ng "$1"
  elif [ "$before" != "$(cat "$2")" ]; then ng "$1 (file was modified)"
  else ok "$1"; fi
}

# 1. 3 pin すべてが置換され、ほかの行は変わらない
f="$TMP/mcp1.yml"; make_mcp "$f"
expected="$(sed -e 's/chrome-devtools-mcp@1.6.0/chrome-devtools-mcp@7.7.7/' \
  -e 's/context7-mcp@3.2.0/context7-mcp@9.9.9/' -e "s/$SHA_OLD/$SHA_NEW/" "$f")"
if run_update "$f" >/dev/null && [ "$expected" = "$(cat "$f")" ]; then
  ok "replaces all three pins and nothing else"
else
  ng "replaces all three pins and nothing else"
fi

# 2. 冪等
if run_update "$f" >/dev/null && [ "$expected" = "$(cat "$f")" ]; then ok "idempotent"; else ng "idempotent"; fi

# 3. dry-run は差分を表示し、ファイルを変えない
f="$TMP/mcp3.yml"; make_mcp "$f"; before="$(cat "$f")"
if out="$(run_update "$f" --dry-run)" && [ "$before" = "$(cat "$f")" ] && grep -q 'chrome-devtools-mcp@7.7.7' <<<"$out"; then
  ok "dry-run prints diff without writing"
else
  ng "dry-run prints diff without writing"
fi

# 4-6. fail-fast: anchor が壊れている
i=4
for pat in '\@upstash\/context7-mcp\@3\.2\.0' 'chrome-devtools-mcp\@1\.6\.0' 'oraios\/serena\@[0-9a-f]{40}'; do
  f="$TMP/mcp$i.yml"; make_mcp "$f"; perl -i -pe "s/$pat/BROKEN/" "$f"
  expect_reject "fail-fast on broken anchor: $pat" "$f"
  i=$((i+1))
done

# 7. fail-fast: anchor が 2 回マッチする
f="$TMP/mcp7.yml"; make_mcp "$f"
printf '\n  # duplicate anchor for test\n  - "@upstash/context7-mcp@3.2.0"\n' >> "$f"
expect_reject "fail-fast when context7 anchor matches more than once" "$f"

# 8. fail-fast: 厳密 semver でない版に解決された
f="$TMP/mcp8.yml"; make_mcp "$f"
CONTEXT7=3.2.2-beta.1 expect_reject "fail-fast on non-strict-semver context7 version" "$f"

# 9. fail-fast: npm / gh が空応答でも silent skip しない
STUB="$TMP/stubbin"; mkdir -p "$STUB"
printf '#!/usr/bin/env bash\nexit 0\n' | tee "$STUB/npm" > "$STUB/gh"; chmod +x "$STUB/npm" "$STUB/gh"
f="$TMP/mcp9.yml"; make_mcp "$f"
if ( unset APM_PINS_CONTEXT7_VERSION APM_PINS_SERENA_SHA APM_PINS_CHROME_VERSION
     PATH="$STUB:$PATH" APM_MCP_FILE="$f" "$SCRIPT" update >/dev/null 2>&1 ); then
  ng "fail-fast when resolution is empty"
else
  ok "fail-fast when resolution is empty"
fi

# 10. gh 解決の成功系: releases/latest → commits/<tag>
GHSTUB="$TMP/ghstub"; mkdir -p "$GHSTUB"
cat > "$GHSTUB/gh" <<'SH'
#!/usr/bin/env bash
# args: api <path> --jq <query>
case "$2" in
  repos/oraios/serena/releases/latest) echo "v9.9.9" ;;
  repos/oraios/serena/commits/v9.9.9) echo "abcdef0123456789abcdef0123456789abcdef01" ;;
  *) exit 1 ;;
esac
SH
chmod +x "$GHSTUB/gh"
f="$TMP/mcp10.yml"; make_mcp "$f"
if ( unset APM_PINS_SERENA_SHA
     PATH="$GHSTUB:$PATH" APM_MCP_FILE="$f" APM_PINS_CONTEXT7_VERSION=9.9.9 APM_PINS_CHROME_VERSION=9.9.9 \
       "$SCRIPT" update >/dev/null ) \
  && grep -q 'oraios/serena@abcdef0123456789abcdef0123456789abcdef01' "$f"; then
  ok "gh tag->sha resolution for serena"
else
  ng "gh tag->sha resolution for serena"
fi

# 11. render-body: 変化した pin だけが出て、版は切り詰めず、SHA は 7 桁に短縮する
b="$TMP/before.yml"; make_mcp "$b"
f="$TMP/mcp11.yml"; make_mcp "$f"
perl -i -pe "s/context7-mcp\@3\.2\.0/context7-mcp\@13.20.30/; s/$SHA_OLD/$SHA_NEW/" "$f"
if out="$(APM_MCP_FILE="$f" "$SCRIPT" render-body "$b")" \
  && grep -qF '| context7 | `3.2.0` | `13.20.30` |' <<<"$out" \
  && grep -qF '| serena | `acee002` | `1111111` |' <<<"$out" \
  && ! grep -q 'chrome-devtools' <<<"$out"; then
  ok "render-body shows only changed pins"
else
  ng "render-body shows only changed pins"
fi

# 12. render-body: 変化なし
if out="$(APM_MCP_FILE="$b" "$SCRIPT" render-body "$b")" && ! grep -q '^|' <<<"$out"; then
  ok "render-body without changes has no table"
else
  ng "render-body without changes has no table"
fi

echo "== $pass passed, $fail failed =="
[ "$fail" -eq 0 ]
