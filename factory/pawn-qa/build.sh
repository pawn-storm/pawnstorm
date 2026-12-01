#!/usr/bin/env bash
# Builds the Pawn QA automation bundle: worker.py and config.json plus OpenHands' shared GitHub
# helpers, the same files the stock templates bundle. Prints the path of the tarball.
# Usage: factory/pawn-qa/build.sh [out-dir]
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=${1:-$here/dist}
# OpenHands/extensions commit whose skills/github/scripts helpers the deployed templates use.
ref=8a97e9b908611c9f79ff150ff5ff7a3951602908
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp "$here/worker.py" "$here/config.json" "$tmp/"
for file in github_client.py agent_conversation.py; do
  curl -fsSL --retry 3 -o "$tmp/$file" \
    "https://raw.githubusercontent.com/OpenHands/extensions/$ref/skills/github/scripts/$file"
done
mkdir -p "$out"
tar -C "$tmp" -czf "$out/pawn-qa.tar.gz" worker.py config.json github_client.py agent_conversation.py
echo "$out/pawn-qa.tar.gz"
