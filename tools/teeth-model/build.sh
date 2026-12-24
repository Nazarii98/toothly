#!/bin/sh
# Rebuilds teeth.glb from the source scans. usage: build.sh <work-folder> <python>
# The GLB lands in <work-folder>/build/teeth.glb; copy it to assets/models once it looks right.
set -e
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1/build" && cd "$1/build"
rm -f ridge_*.pkl
"$2" "$here/fetch.py"
"$2" "$here/canon.py"
for scan in 14_U 14_L 04_U 04_L; do "$2" "$here/seg.py" "$scan"; done
"$2" "$here/teeth.py"
"$2" "$here/gum.py"
"$2" "$here/finish.py" teeth.glb
"$2" "$here/check_gums.py" teeth.glb
node "$here/validate.mjs" teeth.glb
