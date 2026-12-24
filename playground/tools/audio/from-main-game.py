"""python3 from-main-game.py <docs/sfx.js> <clips folder>: takes the free (CC0) recordings the main game already uses."""
import base64, json, os, sys
WANT = 'typing mouse chair sit stand jump land paper mug door knock printer phone coffee sip camera cough sneeze snore clap slap horn step/carpet step/tile loop/office loop/birds loop/traffic laugh/m laugh/f sigh/m sigh/f yawn/m gasp/m gasp/f'.split()
text = open(sys.argv[1], encoding='utf8').read(); data = json.JSONDecoder().raw_decode(text[text.index('Snd.load(') + 9:])[0]
def takes(v): return takes(list(v.values())) if isinstance(v, dict) else [t for x in v for t in takes(x)] if isinstance(v, list) else [v]
for name in WANT:
    v = [c for k in data if k == name or k.startswith(name + '/') for c in takes(data[k])]
    if not v: print('missing', name)
    for i, clip in enumerate(v):
        f = os.path.join(sys.argv[2], 'sfx', f'{name}.{i}.keep.mp3'); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'wb').write(base64.b64decode(clip.split(',')[-1]))
