#!/bin/bash
# free-crash.sh <folder with both collections> <clips folder>: the sounds of a crash, cut and layered from CC0 recordings.
# Collections: github.com/Robj1925/free-sfx-library and github.com/zuujis-cc0/opengameart-sound-effect-11. Who recorded what: docs/CREDITS-SOUND.md.
L=$1/free-sfx-library/sounds C=$1/free-sfx-library/sounds/lavender-cc0-sounds S=$2/sfx; mkdir -p "$S"
Y=$(dirname "$(find "$1/opengameart-sound-effect-11" -name 3yell2.wav | head -1)") G=$(find "$1/opengameart-sound-effect-11" -name glass_breaking.wav | head -1) W=$C/warfork-cc0/sounds/players K=$C/kenney_impactsounds/Audio B=$C/75-cc0-breaking-falling-hit-sfx M=$C/100-CC0-wood-metal-SFX R="$C/BB_Retail Therapy Sample Pack" T="$C/bb - Toolbox Rummaging (Sept 2021)"
mix() { local out=$1 graph=$2 in=(); shift 2; for f in "$@"; do in+=(-i "$f"); done; ffmpeg -v error -y -nostdin "${in[@]}" -filter_complex "$graph" -map '[o]' -ac 1 -ar 24000 "$S/$out.wav" || echo "failed: $out"; }
A=aformat=sample_rates=24000:channel_layouts=mono
mix shout-m.3 "[0]$A,atrim=0.2:1.35,asetpts=N/SR/TB,afade=t=out:st=0.75:d=0.4[o]" "$Y/3yell2.wav"
mix shout-f.3 "[0]$A,atrim=0:1.2,afade=t=out:st=0.8:d=0.4[o]" "$W/female/falldeath.ogg"
mix ouch-m.0 "[0]$A,atrim=0.45:0.92,asetpts=N/SR/TB,afade=t=out:st=0.37:d=0.1[o]" "$Y/3grunt1.wav"
mix ouch-m.1 "[0]$A,atrim=0.08:0.5,asetpts=N/SR/TB[o]" "$W/male/pain50.ogg"
mix ouch-f.0 "[0]$A[o]" "$W/female/pain50.ogg"
mix ouch-f.1 "[0]$A[o]" "$W/female/pain100.ogg"
mix fly-wind.0 "[0]$A,atrim=0.1:1.3,asetpts=N/SR/TB,afade=t=in:d=0.25,afade=t=out:st=0.75:d=0.45[o]" "$L/plinkfx/world/wind-2.wav"
# a soft heavy hit, the thump under it, cloth on top
mix body-land.0 "[0]$A,volume=0.8[a];[1]$A,volume=0.7[b];[2]$A,volume=0.9,adelay=15[c];[a][b][c]amix=3:normalize=0,alimiter=limit=0.9,atrim=0:0.5,afade=t=out:st=0.3:d=0.2[o]" "$K/impactSoft_heavy_001.ogg" "$R/Beefy Thud 1.wav" "$L/jinglescript-sfx/cloth-1.wav"
mix body-land.1 "[0]$A,volume=0.8[a];[1]$A,volume=0.7[b];[2]$A,volume=0.9,adelay=10[c];[a][b][c]amix=3:normalize=0,alimiter=limit=0.9,atrim=0:0.5,afade=t=out:st=0.3:d=0.2[o]" "$K/impactSoft_heavy_003.ogg" "$R/Beefy Thud 2.wav" "$L/jinglescript-sfx/cloth-2.wav"
# coarse bristles for the road, cloth over it, slowing down and stopping
SKID="[0]$A,atrim=0.9:1.7,asetpts=N/SR/TB,highpass=f=250,lowpass=f=4200,volume=6[a];[1]$A,atrim=0:0.8,highpass=f=200,volume=2.5[b];[2]$A,volume=0.5[c];[a][b][c]amix=3:normalize=0,alimiter=limit=0.8,afade=t=in:d=0.02,afade=t=out:st=0.25:d=0.55:curve=qsin[o]"
mix body-skid.0 "$SKID" "$T/Big Metal Brush 3.wav" "$R/Course Fabric 2.wav" "$L/plinkfx/footstep/step-gravel-1.wav"
mix body-skid.1 "$SKID" "$T/Big Metal Brush 2.wav" "$R/Scratchy Fabric 2.wav" "$L/plinkfx/footstep/step-gravel-3.wav"
mix windscreen.0 "[0]$A,volume=0.8[a];[1]$A,volume=0.8[b];[2]$A,volume=0.5,adelay=380[c];[3]$A,volume=0.4[d];[a][b][c][d]amix=4:normalize=0,alimiter=limit=0.9[o]" "$G" "$B/bfh1_glass_breaking_06.ogg" "$B/bfh1_glass_falling_02.ogg" "$K/impactPlate_heavy_002.ogg"
mix glass-break.0 "[0]$A,volume=0.9[a];[1]$A,volume=0.45,adelay=200[b];[a][b]amix=2:normalize=0,alimiter=limit=0.9[o]" "$B/bfh1_glass_breaking_06.ogg" "$B/bfh1_glass_falling_04.ogg"
# drawn-out punch, played low and high together, so that it reads as a comic one
mix comic-pow.0 "[0]$A,asetrate=20000,aresample=24000,volume=0.8[a];[1]$A,asetrate=32000,aresample=24000,volume=0.7[b];[a][b]amix=2:normalize=0,acompressor=threshold=-20dB:ratio=6:makeup=4,alimiter=limit=0.9,atrim=0:0.38,afade=t=out:st=0.2:d=0.18[o]" "$K/impactPunch_heavy_002.ogg" "$K/impactPlate_heavy_001.ogg"
mix comic-pow.1 "[0]$A,asetrate=22000,aresample=24000,volume=0.8[a];[1]$A,asetrate=30000,aresample=24000,volume=0.7[b];[a][b]amix=2:normalize=0,acompressor=threshold=-20dB:ratio=6:makeup=4,alimiter=limit=0.9,atrim=0:0.38,afade=t=out:st=0.2:d=0.18[o]" "$K/impactPunch_heavy_004.ogg" "$K/impactPlate_heavy_003.ogg"
mix crash-hard.0 "[0]$A[a];[1]$A,volume=0.8[b];[2]$A,volume=0.8,adelay=60[c];[3]$A,volume=0.5,adelay=140[d];[a][b][c][d]amix=4:normalize=0,alimiter=limit=0.9[o]" "$K/impactPunch_heavy_000.ogg" "$K/impactPlate_heavy_004.ogg" "$B/bfh1_metal_falling_02.ogg" "$M/metal_falling_01.ogg"
mix crash-hard.1 "[0]$A[a];[1]$A,volume=0.8[b];[2]$A,volume=0.7,adelay=40[c];[3]$A,volume=0.6,adelay=220[d];[a][b][c][d]amix=4:normalize=0,alimiter=limit=0.9[o]" "$K/impactPunch_heavy_003.ogg" "$K/impactPlate_heavy_000.ogg" "$M/metal_falling_02.ogg" "$B/bfh1_metal_falling_01.ogg"
mix crash-light.0 "[0]$A,volume=0.8[a];[1]$A,volume=0.6,adelay=30[b];[a][b]amix=2:normalize=0,alimiter=limit=0.9[o]" "$K/impactPlate_heavy_002.ogg" "$B/bfh1_metal_falling_03.ogg"
