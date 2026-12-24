#!/usr/bin/env bash
# Regenerates the placeholder key frames and preview clips. Requires ffmpeg.
# Key frames say "KEY FRAME"; clips say "VIDEO" and have a moving bar, so the two
# states are easy to tell apart when testing.
set -euo pipefail
cd "$(dirname "$0")/.."
FONT="${FONT:-/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf}"
mkdir -p src/assets/placeholder public/media

for i in 1 2 3 4 5 6 7 8; do
  n="0$i"
  ffmpeg -v error -y -f lavfi -i "color=0xd4d4d4:s=1280x720" -frames:v 1 \
    -vf "drawtext=fontfile=$FONT:text='KEY FRAME $n':fontsize=64:fontcolor=0x333333:x=(w-tw)/2:y=(h-th)/2" \
    "src/assets/placeholder/project-$n.png"

  # Project 08 deliberately has no clip, to exercise the image-only card.
  [ "$i" = 8 ] && continue
  clip=(-v error -y -f lavfi -i "color=0x404040:s=640x360:r=15:d=6"
    -f lavfi -i "color=0xf0f0f0:s=60x12:r=15:d=6"
    -filter_complex "[0]drawtext=fontfile=$FONT:text='VIDEO $n':fontsize=36:fontcolor=white:x=(w-tw)/2:y=(h-th)/2[b];[b][1]overlay=x='(W-w)*t/6':y=H-40:shortest=1"
    -an -pix_fmt yuv420p)
  ffmpeg "${clip[@]}" -c:v libvpx-vp9 -crf 40 -b:v 0 "public/media/project-$n.webm"
  ffmpeg "${clip[@]}" -c:v libx264 -crf 30 -movflags +faststart "public/media/project-$n.mp4"
done
