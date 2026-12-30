#!/usr/bin/env bash
# Builds sites at a base commit and in the working tree, and compares what they'd publish: every
# prerendered page's HTML and every image. For checking that a change to shared code (sites/common)
# changes nothing it shouldn't.
#
#     scripts/build_diff.sh [base-ref] [site ...]
#
# base-ref defaults to HEAD; sites default to all but overhang-fixes and threshold. The base is checked out in a
# temporary git worktree that borrows each site's node_modules. Before comparing, the HTML has the
# build's own noise masked: hashed asset names, Svelte's hydration comments and class hashes, the
# build version, and the card images' ?v= hashes (which hash the shared source, so any change to
# sites/common changes them). Images are compared byte for byte. Exit status 1 if anything differs;
# the builds are left in $OUT (default: a temporary directory) for a closer look.
set -euo pipefail

ROOT=$(git rev-parse --show-toplevel)
BASE=${1:-HEAD}
shift || true
SITES=("$@")
[ ${#SITES[@]} -gt 0 ] || SITES=(2026-projection 2026-projection-complicated maori-to-general margins)
OUT=${OUT:-$(mktemp -d)}
WT="$OUT/base-worktree"

cleanup() { git -C "$ROOT" worktree remove --force "$WT" >/dev/null 2>&1 || true; }
trap cleanup EXIT

git -C "$ROOT" worktree add --detach --quiet "$WT" "$BASE"
for s in "${SITES[@]}"; do
	ln -s "$ROOT/sites/$s/node_modules" "$WT/sites/$s/node_modules"
done

build() { # tree site dest
	(cd "$1/sites/$2" && npm run build >"$3.log" 2>&1) || { echo "$2: build failed in $1 (see $3.log)"; exit 1; }
	cp -r "$1/sites/$2/build" "$3"
}

MASK='s/[A-Za-z0-9_-]{8}\.(js|css)/HASH.\1/g; s/(og|square|story)\.png\?v=[0-9a-f]+/CARD/g; s/svelte-[a-z0-9]+/svelte-X/g; s/<!--[^>]*-->//g; s/__sveltekit_[a-z0-9]+/__sveltekit_X/g; s/version: "[0-9]+"/version: "V"/g'

status=0
for s in "${SITES[@]}"; do
	build "$WT" "$s" "$OUT/$s-base"
	build "$ROOT" "$s" "$OUT/$s-now"
	pages=0; pages_differ=0; images=0; images_differ=0
	while IFS= read -r f; do
		pages=$((pages + 1))
		if ! cmp -s <(sed -E "$MASK" "$OUT/$s-base/$f") <(sed -E "$MASK" "$OUT/$s-now/$f" 2>/dev/null); then
			pages_differ=$((pages_differ + 1)); [ $pages_differ -le 5 ] && echo "  $s: page differs: $f"
		fi
	done < <(cd "$OUT/$s-base" && find . -name '*.html' | sort)
	while IFS= read -r f; do
		images=$((images + 1))
		if ! cmp -s "$OUT/$s-base/$f" "$OUT/$s-now/$f"; then
			images_differ=$((images_differ + 1)); [ $images_differ -le 5 ] && echo "  $s: image differs: $f"
		fi
	done < <(cd "$OUT/$s-base" && find . \( -name '*.png' -o -name '*.svg' \) | sort)
	extra=$(comm -13 <(cd "$OUT/$s-base" && find . -type f | sed -E 's/[A-Za-z0-9_-]{8}\.(js|css)$/HASH.\1/' | sort -u) \
		<(cd "$OUT/$s-now" && find . -type f | sed -E 's/[A-Za-z0-9_-]{8}\.(js|css)$/HASH.\1/' | sort -u) | wc -l)
	echo "$s: $pages pages, $pages_differ differ; $images images, $images_differ differ; $extra new files"
	[ $pages_differ -eq 0 ] && [ $images_differ -eq 0 ] && [ "$extra" -eq 0 ] || status=1
done
echo "builds in $OUT"
exit $status
