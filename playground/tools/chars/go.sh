#!/bin/bash
# go.sh id out size shots...   build, pack, look (Blender chatter hidden)
cd "$(dirname "$0")"; python3 build.py ${1//,/ } 2>&1 | grep -v Blender; node pack.mjs | tail -1; node view.mjs $2 $3 $1 "${@:4}" 2>&1 | grep -E "ERR|rror|tris" 
