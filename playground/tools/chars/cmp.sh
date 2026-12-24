#!/bin/bash
# cmp.sh out id [id id]: sheet crop | same view | head | back, one row each
cd "$(dirname "$0")"; o=$1; shift; i=0; L=()
for c in "$@"; do node view.mjs /tmp/ch/_c$c.png 420x560 $c '{"dist":6.4,"fov":17,"yaw":0.62,"h":0.6,"at":[0,0.80,0]}' '{"yaw":0.25,"dist":5,"fov":9.5,"at":[0,1.22,0],"h":1.25}' '{"yaw":2.7,"dist":6.4,"fov":17,"at":[0,0.80,0]}' "${EXTRA:-{\"yaw\":1.45,\"dist\":5,\"fov\":9.5,\"at\":[0,1.22,0],\"h\":1.25\}}" 2>&1 | grep -E "ERR|rror"; done
python3 - $o "$@" <<'PY'
import sys
from PIL import Image
R=[]
for c in sys.argv[2:]:
    a=Image.open(f'/tmp/ch/_c{c}.png');b=Image.open(f'/tmp/ch/{c}_s.png');b=b.resize((int(b.width*560/b.height),560),3);s=Image.new('RGB',(420+a.width,560));s.paste(b.crop((0,0,min(420,b.width),560)),(0,0));s.paste(a,(420,0));R.append(s)
s=Image.new('RGB',(R[0].width,560*len(R)))
for i,r in enumerate(R): s.paste(r,(0,560*i))
s.save(sys.argv[1],quality=90)
PY
