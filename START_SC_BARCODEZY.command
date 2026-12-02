#!/bin/bash
# Open the local working copy; GitHub Desktop handles all Git operations.
cd "$(dirname "$0")" || exit 1
for candidate in python3 python3.12 python3.11 python3.13 python3.14; do
  if command -v "$candidate" >/dev/null 2>&1 && "$candidate" -c 'import sys; sys.exit(sys.version_info < (3, 8))' >/dev/null 2>&1; then
    "$candidate" tools/local_preview.py
    status=$?
    if [ "$status" -ne 0 ]; then read -r -p 'Press Return to close... '; fi
    exit "$status"
  fi
done
printf '%s\n' 'Python 3.8+ is required. Install Python 3 from https://www.python.org/downloads/macos/ and reopen this file.'
read -r -p 'Press Return to close... '
exit 1
