#!/usr/bin/env bash
# 도입부 최종 영상의 후처리와 30초 미리 보기. 저장소 루트에서 실행: bash tools/media/intro.sh
# 필요: ffmpeg 8. 먼저 tools/media/m1.sh로 보정한 창고 전경을 만들어 둔다.
set -euo pipefail

SRC=assets-src
OUT=docs/m1
RAW="$SRC/video/sohee-intro-26s-raw.mp4"
CLIP="$SRC/video/sohee-intro-26s-1920.mp4"
mkdir -p "$OUT"

# 1. 오디오 트랙 제거, 1890x1080 → 1920x1080(원래 비율), 정확히 26.0초
ffmpeg -v error -y -i "$RAW" -an -t 26 \
  -vf "scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p" \
  -c:v libx264 -preset slow -crf 16 -movflags +faststart "$CLIP"

# 2. 30초 화면의 왼쪽 면: 트레이 정물을 1056x1080으로 채우고 오른쪽 864px은 지면색
ffmpeg -v error -y -i docs/concept/product-tray-v1.png \
  -vf "scale=1056:-2,crop=1056:1080:0:(ih-1080)/2,pad=1920:1080:0:0:color=0xF6F6F3,format=rgb24" \
  "$SRC/images/decision-left-page-preview.png"

# 3. 미리 보기: 전경 4초 → 소희 26초 → 30초의 트레이 3초 (장부 UI는 M2·M3에서)
ffmpeg -v error -y \
  -loop 1 -framerate 24 -t 4 -i "$SRC/images/warehouse-wide-v2-graded-1920.png" \
  -i "$CLIP" \
  -loop 1 -framerate 24 -t 3 -i "$SRC/images/decision-left-page-preview.png" \
  -filter_complex "[0:v]format=yuv420p,setsar=1[w];[1:v]fps=24,format=yuv420p,setsar=1[c];[2:v]format=yuv420p,setsar=1[t];[w][c][t]concat=n=3:v=1:a=0" \
  -c:v libx264 -preset slow -crf 18 -movflags +faststart "$OUT/intro-preview.mp4"

echo "done"
