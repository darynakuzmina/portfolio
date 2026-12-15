#!/bin/bash
# Makes phone-sized copies of the site's videos, GIFs and pictures in the folder "m/".
# Originals are NOT touched. Run inside your site folder:  bash make-mobile.sh
# Delete the old folder first (rm -rf m) to remake everything smaller.
mkdir -p m
SKIP=( -not -path './m/*' -not -path './cards/*' -not -path './.git/*' -not -path './node_modules/*' -not -path './favicon*' )

# videos + GIFs -> small mp4 (no sound) and a still picture
find . -type f \( -iname "*.mp4" -o -iname "*.mov" -o -iname "*.m4v" -o -iname "*.gif" \) "${SKIP[@]}" -print0 |
while IFS= read -r -d '' f; do
  base="$(basename "$f")"; name="${base%.*}"
  if [ ! -f "m/$name.mp4" ]; then
    echo "video: $f"
    ffmpeg -nostdin -y -loglevel error -i "$f" -an -c:v libx264 -crf 29 -preset medium \
      -vf "fps=24,scale='min(720,iw)':-2" -pix_fmt yuv420p -movflags +faststart "m/$name.mp4"
  fi
  if [ ! -f "m/$name.jpg" ]; then
    ffmpeg -nostdin -y -loglevel error -ss 0.3 -i "$f" -frames:v 1 -vf "scale='min(720,iw)':-2" -q:v 7 "m/$name.jpg" \
      || ffmpeg -nostdin -y -loglevel error -i "$f" -frames:v 1 -vf "scale='min(720,iw)':-2" -q:v 7 "m/$name.jpg"
  fi
done

# pictures -> small jpg (or small png when the picture has transparency)
find . -type f \( -iname "*.jpg" -o -iname "*.jpeg" -o -iname "*.png" \) "${SKIP[@]}" -print0 |
while IFS= read -r -d '' f; do
  base="$(basename "$f")"; name="${base%.*}"
  [ -f "m/$name.p.jpg" ] && continue
  [ -f "m/$name.p.png" ] && continue
  echo "picture: $f"
  fmt="$(ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt -of csv=p=0 "$f" 2>/dev/null)"
  if [[ "$fmt" == *a* && "$f" == *.[pP][nN][gG] ]]; then
    ffmpeg -nostdin -y -loglevel error -i "$f" -vf "scale='min(1100,iw)':-2" "m/$name.p.png"
  else
    ffmpeg -nostdin -y -loglevel error -i "$f" -vf "scale='min(1100,iw)':-2" -q:v 4 "m/$name.p.jpg"
  fi
done

echo; echo "Done. Total size of m:"; du -sh m; ls -lh m | sort -k5 -h | tail -6