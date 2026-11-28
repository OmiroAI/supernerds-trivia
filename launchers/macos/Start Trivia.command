#!/bin/bash
cd "$(dirname "$0")/../.." || exit 1
bash scripts/desktop.sh start
result=$?
printf "\nPress Return to close this window..."
read -r ignored
exit "$result"
