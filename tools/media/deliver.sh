#!/usr/bin/env bash
# 배포용 소희 영상과 첫 프레임(계획서 7.3, M4). 저장소 루트에서 실행: bash tools/media/deliver.sh
# 필요: ffmpeg 8.
#
# 편집 원본(assets-src/video/sohee-intro-26s-1920.mp4, CRF 16, 15.2MB)과 같은 처리를 원본 영상에 다시 걸고
# CRF 22로 인코딩한다. M4에서 CRF 20/22/24를 비교했다(원본 대비 SSIM 0.9951 / 0.9945 / 0.9938,
# 7.1 / 4.8 / 3.2MB). 얼굴과 벽의 계조에서 CRF 16과 구별되지 않는 22를 골랐다.
set -euo pipefail

RAW=assets-src/video/sohee-intro-26s-raw.mp4
OUT=public/media

# 오디오 트랙 제거, 1890x1080 → 1920x1080, 정확히 26.0초. 처음부터 재생할 수 있게 faststart
ffmpeg -v error -y -i "$RAW" -an -t 26 \
  -vf "scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p" \
  -c:v libx264 -preset veryslow -tune film -crf 22 -movflags +faststart "$OUT/sohee-intro.mp4"

# 첫 프레임: 영상이 그려지기 전에 보이는 포스터
ffmpeg -v error -y -i "$OUT/sohee-intro.mp4" -frames:v 1 -c:v libwebp -quality 90 "$OUT/sohee-intro.poster.webp"

ls -l "$OUT/sohee-intro.mp4" "$OUT/sohee-intro.poster.webp"
