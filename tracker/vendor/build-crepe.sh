#!/bin/sh
# Rebuilds vendor/crepe.js + vendor/crepe.css: the Milkdown Crepe editor used by the journal's writing box.
# Only the journal set of features is bundled ("/" menu + drag handles, selection toolbar, link pop-up,
# checklists, placeholder). The tracker itself has no build step; run this only when updating Crepe.
#   sh tracker/vendor/build-crepe.sh
set -e
CREPE=7.23.0
ESBUILD=0.25.0
OUT="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
cd "$TMP"
npm init -y >/dev/null
npm i --silent "@milkdown/crepe@$CREPE" "esbuild@$ESBUILD"
cat > entry.js <<'JS'
export { CrepeBuilder } from '@milkdown/crepe/builder';
export { blockEdit } from '@milkdown/crepe/feature/block-edit';
export { toolbar } from '@milkdown/crepe/feature/toolbar';
export { linkTooltip } from '@milkdown/crepe/feature/link-tooltip';
export { listItem } from '@milkdown/crepe/feature/list-item';
export { placeholder } from '@milkdown/crepe/feature/placeholder';
export { cursor } from '@milkdown/crepe/feature/cursor';
export { editorViewCtx, remarkStringifyOptionsCtx } from '@milkdown/kit/core';
export { replaceAll } from '@milkdown/kit/utils';
export { Selection } from '@milkdown/kit/prose/state';
JS
T=node_modules/@milkdown/crepe/lib/theme/common
printf '@import "%s";\n' $T/prosemirror.css $T/reset.css $T/block-edit.css $T/cursor.css $T/link-tooltip.css $T/list-item.css $T/placeholder.css $T/toolbar.css > entry.css
npx esbuild entry.js --bundle --minify --format=esm --legal-comments=none --outfile="$OUT/crepe.js" --log-level=warning
npx esbuild entry.css --bundle --minify --outfile="$OUT/crepe.css" --log-level=warning
rm -rf "$TMP"
printf 'crepe.js %s KB, crepe.css %s KB (Crepe %s)\n' $(( $(wc -c < "$OUT/crepe.js") / 1024 )) $(( $(wc -c < "$OUT/crepe.css") / 1024 )) "$CREPE"
