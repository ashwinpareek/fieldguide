#!/usr/bin/env bash
# Builds the Chrome extension into dist-ext/ and zips it into public/ for download from the site.
set -euo pipefail
cd "$(dirname "$0")"
npx vite build -c extension/vite.config.js
npx vite build -c extension/vite.content.config.js
(cd dist-ext && rm -f ../public/fieldguide-extension.zip && zip -qr ../public/fieldguide-extension.zip .)
echo "extension -> dist-ext/ and public/fieldguide-extension.zip"
