#!/bin/bash
# Local-only launcher, no credentials in source, history, or files.
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo "Requires Node.js 18+."; exit 1; }
printf 'GDB HTTPS webservice URL (end with /webservice.php), or Enter for mock-only: '
IFS= read -r GDB_WEBSERVICE_URL
if [ -n "$GDB_WEBSERVICE_URL" ]; then
  printf 'GDB username: '; IFS= read -r GDB_USERNAME
  printf 'GDB Access Key (hidden): '; IFS= read -rs GDB_ACCESS_KEY; printf '\n'
  export GDB_WEBSERVICE_URL GDB_USERNAME GDB_ACCESS_KEY
  printf '1 = list Products metadata; 2 = start local workbench; 3 = map actual fields: '; IFS= read -r choice
  if [ "$choice" = "1" ]; then node server.mjs --describe; exit $?; fi
  if [ "$choice" = "3" ]; then node server.mjs --map; exit $?; fi
  printf 'Reviewed field-map JSON path (leave blank to check connection only): '; IFS= read -r GDB_FIELD_MAP
  export GDB_FIELD_MAP
fi
node server.mjs
