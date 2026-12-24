#!/usr/bin/env bash
# ============================================================
# Optimiza las imagenes para web.
#   entrada : _originales/img/*
#   salida  : assets/img/*   (mismo nombre, se pisa)
#
# Criterio:
#   - techo de 2400px de ancho. Habia imagenes de 8000 y hasta
#     15000px que en pantalla nunca se ven a mas de ~1200.
#     2400 deja margen de sobra para el zoom de los boards.
#   - JPEG a calidad ~85
#   - PNG se mantiene PNG (varios tienen transparencia y se usan
#     como mascara o recorte); solo se redimensiona.
#   - nunca agranda una imagen chica.
#
# uso:  FFBIN=/ruta/al/bin/de/ffmpeg bash tools/compress-img.sh
# ============================================================
set -u
FF="${FFBIN:-}/ffmpeg.exe"
[ -x "$FF" ] || { echo "No encuentro ffmpeg en FFBIN=$FFBIN"; exit 1; }

BASE="$(cd "$(dirname "$0")/.." && pwd)"
IN="$BASE/_originales/img"
OUT="$BASE/assets/img"
MAXW=2400

total_in=0; total_out=0; n=0
for f in "$IN"/*; do
  [ -e "$f" ] || continue
  name="$(basename "$f")"
  case "$name" in favicon.png|og.jpg) continue;; esac
  dest="$OUT/$name"
  in_b=$(stat -c%s "$f")
  case "${name,,}" in
    *.png)  "$FF" -y -hide_banner -loglevel error -i "$f" \
              -vf "scale='min($MAXW,iw)':-2:flags=lanczos" \
              -compression_level 100 "$dest" </dev/null ;;
    *.jpg|*.jpeg) "$FF" -y -hide_banner -loglevel error -i "$f" \
              -vf "scale='min($MAXW,iw)':-2:flags=lanczos" \
              -q:v 4 "$dest" </dev/null ;;
    *) cp "$f" "$dest" ;;
  esac
  [ -s "$dest" ] || { echo "FALLO $name"; cp "$f" "$dest"; }
  out_b=$(stat -c%s "$dest")
  # si quedo mas grande que el original, conservar el original
  if [ "$out_b" -gt "$in_b" ]; then cp "$f" "$dest"; out_b=$in_b; fi
  total_in=$((total_in+in_b)); total_out=$((total_out+out_b)); n=$((n+1))
done
echo "-------------------------------------------------------"
printf "%s imagenes   %s MB  ->  %s MB\n" "$n" "$((total_in/1048576))" "$((total_out/1048576))"
