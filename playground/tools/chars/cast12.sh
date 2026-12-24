#!/bin/bash
# all twelve in two rows -> $1
cd "$(dirname "$0")"; P=${2:-stand}; COLS=1 node view.mjs $1 1800x640 fresher,gamer,achiever,fashionista,corporate,traditional "{\"dist\":7.8,\"yaw\":${3:-0.5},\"pose\":\"$P\",\"at\":[0,0.8,0],\"lod\":${4:-0}}" "{\"ids\":\"uncle,lazy,hr,survivor,intern,bro\",\"dist\":7.8,\"yaw\":${3:-0.5},\"pose\":\"$P\",\"at\":[0,0.8,0],\"lod\":${4:-0}}" 2>&1 | grep -E "ERR|rror|tris"
