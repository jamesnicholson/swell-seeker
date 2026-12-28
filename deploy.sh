#!/bin/sh
# Puts dist/index.html on the gh-pages branch, which GitHub Pages serves. Never touches the working branch.
set -e
page=$(git hash-object -w dist/index.html); empty=$(printf '' | git hash-object -w --stdin)
tree=$(printf '100644 blob %s\tindex.html\n100644 blob %s\t.nojekyll\n' "$page" "$empty" | git mktree)
git fetch -q origin gh-pages 2>/dev/null && parent="-p $(git rev-parse FETCH_HEAD)" || parent=""
commit=$(git commit-tree "$tree" $parent -m "Deploy $(git rev-parse --short HEAD)")
git push -q origin "$commit:refs/heads/gh-pages" && echo "deployed $(git rev-parse --short HEAD)"
