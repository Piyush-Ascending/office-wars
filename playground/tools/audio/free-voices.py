"""python3 free-voices.py <kokoro.onnx> <voices.bin> <lines.json> <clips folder>
Speaks every conversation line, and the shouts of a crash, with the open Kokoro-82M model (hexgrad, Apache 2.0) through kokoro-onnx (thewh1teagle, MIT).
Both model files: https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0. Needs: pip install kokoro-onnx soundfile, and ffmpeg.
lines.json comes from lines.mjs. Each character is a blend of two of the model's voices, so nobody sounds like one stock voice or like a real person."""
import json, os, re, subprocess, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

# voices blended, pace, pitch in semitones
WHO = {
    'fresher': ('am_puck hm_omega', 1.0, 0), 'hr': ('af_bella hf_alpha', 1.0, 0), 'uncle': ('bm_george hm_psi', .92, -1),
    'gamer': ('am_echo hm_omega', 1.06, .5), 'achiever': ('am_michael hm_psi', 1.1, .3), 'lazy': ('am_onyx hm_omega', .86, -.5),
    'survivor': ('am_liam hm_psi', .95, 0), 'bro': ('am_fenrir hm_psi', 1.0, -.7), 'fashionista': ('bf_isabella hf_beta', 1.02, .5),
    'corporate': ('af_sarah hf_beta', 1.02, 0), 'traditional': ('bf_emma hf_alpha', .94, -1), 'intern': ('af_heart hf_alpha', 1.06, 1),
}
# a mood changes pace and pitch a little
MOOD = {'excited': (1.07, 1), 'laugh': (1.05, .8), 'sad': (.93, -.6), 'sleepy': (.9, -.6), 'shock': (1.04, 1.2), 'furious': (1.05, .6), 'angry': (1.03, .4), 'thinking': (.97, 0), 'flat': (.97, -.3), 'smug': (.97, -.2)}
# written so that the model says them the Indian way, or at all
SAY = [('1998', 'nineteen ninety-eight'), ('Slide 41', 'Slide forty-one'), (r'\bbeta\b', 'bayta'), ('Aloo', 'Aaloo'), ('MADE IT', 'made it'), (r'\.\.\.!', '!'), ('[“”]', ''), ('’', "'")]
# the same after the text has become sounds
SOUND = [('wˌʌt ðə!', 'wˈʌt ðˈʌ!'), ('bˈeɪɾə', 'bˈeɪtə'), (r'p[ˈˌ]?[æa]ɹəθə(z?)', r'pəɹˈɑːtə\1')]
# name: (character, words, pace, semitones). Spoken higher, then driven hard: the model itself never shouts
SHOUT = {
    'shout-m.0': ('fresher', 'Oh shit!', 1.0, 2.5), 'shout-m.1': ('fresher', 'Oh no!', .9, 2.5), 'shout-m.2': ('fresher', 'What the!', .92, 2),
    'shout-f.0': ('hr', 'Oh, shit!', 1.12, 2.5), 'shout-f.1': ('hr', 'Oh no!', .95, 1), 'shout-f.2': ('hr', 'What the!', .92, 1.5),
    'grumble-m.0': ('fresher', 'Seriously?!', 1.0, 1.2), 'grumble-m.1': ('fresher', 'Ow... my back.', .92, 0), 'grumble-m.2': ('fresher', 'Not again, yaar.', .95, .3),
    'grumble-f.0': ('hr', 'Seriously?!', 1.0, 1), 'grumble-f.1': ('hr', 'Not again, yaar.', .95, .3),
}
model, voices, lines, root = sys.argv[1:]
speaker, V = Kokoro(model, voices), np.load(voices)

def shh(rate):
    n = int(rate * .42); s = np.fft.rfft(np.random.default_rng(3).standard_normal(n)); f = np.fft.rfftfreq(n, 1 / rate); s *= np.exp(-((f - 3300) / 1300) ** 2); a = np.fft.irfft(s, n); t = np.arange(n) / rate
    return np.concatenate([a / abs(a).max() * .3 * np.minimum(1, t / .05) * np.minimum(1, (.42 - t) / .14), np.zeros(int(rate * .16))]).astype(np.float32)

def record(who, text, pace, up, out, extra=''):
    quiet = text.startswith('Shh.'); text = text[4:].strip() if quiet else text  # the model spells it out as letters
    names = WHO[who][0].split(); lang = 'en-gb' if names[0][0] == 'b' else 'en-us'; sounds = speaker.tokenizer.phonemize(text, lang)
    for a, b in SOUND: sounds = re.sub(a, b, sounds)
    a, rate = speaker.create(sounds, is_phonemes=True, voice=sum(V[n] for n in names) / len(names), speed=pace / 2 ** (up / 12), lang=lang)
    if quiet: a = np.concatenate([shh(rate), a])
    os.makedirs(os.path.dirname(out), exist_ok=True); raw = out + '.raw.wav'; sf.write(raw, a, rate)
    # playing faster lifts the pitch; the pace above was lowered by as much
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-nostdin', '-i', raw, '-af', f'asetrate={round(rate * 2 ** (up / 12))},aresample=24000{extra}', out], check=True); os.remove(raw)

for l in json.load(open(lines, encoding='utf8')):
    text = l['text']
    for a, b in SAY: text = re.sub(a, b, text)
    pace, up = MOOD.get(l['mood'], (1, 0)); record(l['who'], text, WHO[l['who']][1] * pace, WHO[l['who']][2] + up, os.path.join(root, 'say', l['who'], l['key'] + '.wav'))
for name, (who, text, pace, up) in SHOUT.items():
    hard = ',highpass=f=180,acompressor=threshold=-28dB:ratio=6:attack=3:release=80:makeup=8,equalizer=f=2600:t=q:w=1:g=5,volume=3dB,asoftclip=type=tanh' if name.startswith('shout') else ',acompressor=threshold=-24dB:ratio=4:makeup=6'
    record(who, text, pace, up, os.path.join(root, 'sfx', name + '.wav'), hard)
