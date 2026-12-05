#!/bin/sh
# Start headless Chrome for a playtest, with a named profile that keeps the game's save.
# usage: sh start-chrome.sh [profile-name]      (run in the background; it does not return)
# The profile lives outside OneDrive so the browser's files are not synced.
NAME=${1:-playtest}
ROOT="${LOCALAPPDATA:-$HOME/AppData/Local}/AdventuresPlaytest/profiles"
mkdir -p "$ROOT/$NAME"
DIR=$(cd "$ROOT/$NAME" && pwd -W 2>/dev/null || pwd)
exec "C:/Program Files/Google/Chrome/Application/chrome.exe" --headless=new \
    --remote-debugging-port="${PORT:-9333}" --user-data-dir="$DIR" \
    --window-size=1440,900 --no-first-run --no-default-browser-check about:blank
