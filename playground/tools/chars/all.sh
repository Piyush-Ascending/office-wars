#!/bin/bash
# all.sh [id ...]  build several at once (three jobs), then pack
cd "$(dirname "$0")"; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
printf '%s\n' ${@:-fresher gamer achiever fashionista corporate traditional uncle lazy hr survivor intern bro props} | xargs -P 4 -I{} sh -c 'python3 build.py {} 2>&1 | grep -v Blender | grep -E "tris|prop|Error|line" | cut -c1-${W:-60}'
node pack.mjs | tail -14
