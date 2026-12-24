#!/usr/bin/env bash
# ============================================================
# Comprime los .mp4 originales para web.
#   entrada : _originales/video/*.mp4   (fuera de git)
#   salida  : assets/video/*.mp4        (lo que se publica)
#
# Criterio:
#   - techo de 1920px de ancho (los 4K bajan; el resto no se toca)
#   - CRF 26 con techo de bitrate 3500k: el material facil pesa poco
#     y el material complejo (motion graphics con grano) no se dispara
#   - faststart: arranca sin bajar el archivo entero
#   - yuv420p + H.264: reproduce en todos lados
#
# uso:  FFBIN=/ruta/al/bin/de/ffmpeg bash tools/compress-video.sh
# ============================================================
set -u
FF="${FFBIN:-}/ffmpeg.exe"
[ -x "$FF" ] || { echo "No encuentro ffmpeg en FFBIN=$FFBIN"; exit 1; }

BASE="$(cd "$(dirname "$0")/.." && pwd)"
IN="$BASE/_originales/video"
OUT="$BASE/assets/video"
mkdir -p "$OUT"

total_in=0; total_out=0; n=0
for f in "$IN"/*.mp4; do
  [ -e "$f" ] || continue
  name="$(basename "$f")"
  dest="$OUT/$name"
  in_b=$(stat -c%s "$f")
  if [ ! -s "$dest" ]; then
    "$FF" -y -hide_banner -loglevel error -i "$f" \
       -vf "scale='min(1920,iw)':-2:flags=lanczos" \
       -c:v libx264 -preset slow -crf 26 \
       -maxrate 3500k -bufsize 7000k \
       -profile:v high -level 4.1 -pix_fmt yuv420p \
       -c:a aac -b:a 128k -ac 2 \
       -movflags +faststart "$dest" </dev/null
  fi
  [ -s "$dest" ] || { printf "FALLO %s\n" "$name"; continue; }
  out_b=$(stat -c%s "$dest")
  printf "%-38s %5s MB -> %4s MB\n" "${name:0:37}" "$((in_b/1048576))" "$((out_b/1048576))"
  total_in=$((total_in+in_b)); total_out=$((total_out+out_b)); n=$((n+1))
done
echo "-------------------------------------------------------"
printf "%s videos   %s MB  ->  %s MB\n" "$n" "$((total_in/1048576))" "$((total_out/1048576))"
