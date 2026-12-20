#!/bin/bash
# Build the app, lock it with SITE_PASSWORD, and publish it to the gh-pages branch.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SITE_PASSWORD:?Set SITE_PASSWORD first}"
npx vite build
node scripts/encrypt.mjs dist/index.html
touch dist/.nojekyll
TMP=$(mktemp -d)
cp dist/index.html dist/.nojekyll "$TMP/"
cd "$TMP"
git init -q -b gh-pages
git add -A
git -c user.name="${GIT_NAME:-meshalyafei}" -c user.email="${GIT_EMAIL:-354102384+meshalyafei@users.noreply.github.com}" commit -qm "Publish locked app"
git push -f "${REMOTE_URL:-https://github.com/meshalyafei/fallen-ashes-writer}" gh-pages
