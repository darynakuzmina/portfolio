#!/bin/bash
# Makes the big pictures and videos in the site folder smaller, keeping their names.
# Run it INSIDE your site folder:   bash optimize.sh
# Your untouched originals are copied to ~/Desktop/site-originals first.

BACKUP="$HOME/Desktop/site-originals"
VIDEO_WIDTH=1080     # widest a video may be (pixels)
VIDEO_CRF=27         # video quality: lower = sharper and bigger (24 sharp .. 30 small)
IMAGE_MAX=2400       # longest side of a picture (pixels)
IMAGE_QUALITY=78     # jpeg quality 1..100

mkdir -p "$BACKUP"
size() { stat -f%z "$1"; }
mb()   { awk -v b="$1" 'BEGIN{printf "%.1f MB", b/1048576}'; }

if ! command -v ffmpeg >/dev/null 2>&1; then echo "ffmpeg not found - videos will be skipped."; fi

echo "=== Videos (over 3 MB) ==="
find . -maxdepth 1 -type f \( -iname "*.mp4" -o -iname "*.mov" \) -size +3M -print0 |
while IFS= read -r -d '' f; do
  f="${f#./}"
  command -v ffmpeg >/dev/null 2>&1 || break
  before=$(size "$f")
  cp -n "$f" "$BACKUP/"
  tmp="$(mktemp -t optvid).mp4"
  if ffmpeg -nostdin -y -loglevel error -i "$f" -an -c:v libx264 -crf "$VIDEO_CRF" -preset slow \
       -vf "scale='min($VIDEO_WIDTH,iw)':-2" -pix_fmt yuv420p -movflags +faststart -f mp4 "$tmp"; then
    after=$(size "$tmp")
    if [ "$after" -lt "$before" ]; then mv "$tmp" "$f"; echo "$f: $(mb $before) -> $(mb $after)"
    else rm -f "$tmp"; echo "$f: already small, kept"; fi
  else rm -f "$tmp"; echo "$f: FAILED, original kept"; fi
done

echo "=== Pictures (over 1 MB) ==="
find . -maxdepth 1 -type f \( -iname "*.jpg" -o -iname "*.jpeg" -o -iname "*.png" \) -size +1M -print0 |
while IFS= read -r -d '' f; do
  f="${f#./}"
  before=$(size "$f")
  cp -n "$f" "$BACKUP/"
  w=$(sips -g pixelWidth "$f"  | awk '/pixelWidth/{print $2}')
  h=$(sips -g pixelHeight "$f" | awk '/pixelHeight/{print $2}')
  longest=$(( w > h ? w : h ))
  case "$f" in
    *.png|*.PNG)
      [ "$longest" -gt "$IMAGE_MAX" ] && sips -Z "$IMAGE_MAX" "$f" >/dev/null
      if command -v pngquant >/dev/null 2>&1; then pngquant --quality=70-90 --skip-if-larger --force --ext .png "$f" 2>/dev/null; fi ;;
    *)
      if [ "$longest" -gt "$IMAGE_MAX" ]; then sips -Z "$IMAGE_MAX" -s formatOptions "$IMAGE_QUALITY" "$f" >/dev/null
      else sips -s formatOptions "$IMAGE_QUALITY" "$f" >/dev/null; fi ;;
  esac
  after=$(size "$f")
  echo "$f: $(mb $before) -> $(mb $after)"
done

echo "Done. Originals are in $BACKUP"