#!/bin/bash
# Makes phone-sized copies of every video in the site, into the folder "m/".
# Also makes one still picture per video (shown instantly while the video loads).
# Your originals are NOT touched. Run it inside your site folder:  bash make-mobile.sh
mkdir -p m
find . -type f \( -iname "*.mp4" -o -iname "*.mov" -o -iname "*.m4v" \) \
  -not -path "./m/*" -not -path "./cards/*" -not -path "./.git/*" -not -path "./node_modules/*" -print0 |
while IFS= read -r -d '' f; do
  base="$(basename "$f")"; name="${base%.*}"
  if [ ! -f "m/$name.mp4" ]; then
    echo "video: $f"
    ffmpeg -nostdin -y -loglevel error -i "$f" -an -c:v libx264 -crf 28 -preset medium \
      -vf "scale='min(900,iw)':-2,fps=30" -pix_fmt yuv420p -movflags +faststart "m/$name.mp4"
  fi
  if [ ! -f "m/$name.jpg" ]; then
    ffmpeg -nostdin -y -loglevel error -ss 0.3 -i "$f" -frames:v 1 -vf "scale='min(900,iw)':-2" -q:v 6 "m/$name.jpg" \
      || ffmpeg -nostdin -y -loglevel error -i "$f" -frames:v 1 -vf "scale='min(900,iw)':-2" -q:v 6 "m/$name.jpg"
  fi
done
echo; echo "Done. Sizes:"; du -sh m; ls -lh m | sort -k5 -h | tail -8