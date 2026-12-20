#!/usr/bin/env bash
set -euo pipefail

check_name=$1
shift

# Catalog assertions can include lesson text. Allow full diagnostics on local runs only.
if [[ ${GITHUB_ACTIONS:-} != true && ${WTG_CATALOG_VERBOSE:-} == 1 ]]; then
  exec "$@"
fi

if "$@" >/dev/null 2>&1; then
  printf 'PASS %s\n' "$check_name"
else
  status=$?
  printf 'FAIL %s (exit %d)\n' "$check_name" "$status" >&2
  exit "$status"
fi
