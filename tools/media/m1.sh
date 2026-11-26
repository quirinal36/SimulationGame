#!/usr/bin/env bash
# M1 산출물을 원본에서 다시 만든다. 저장소 루트에서 실행: bash tools/media/m1.sh
# 필요: ffmpeg 8
set -euo pipefail

SRC=assets-src
OUT=docs/m1
mkdir -p "$OUT"

# 1. 창고 전경 색 보정 + 1920x1080
#    미디엄 숏(화이트 셔츠 룩)에 맞춰 분홍기를 빼고(파랑 -2%), 밝기 -6%, 채도 -10%.
ffmpeg -v error -y -i docs/concept/warehouse-wide-v2.png \
  -vf "format=rgb24,colorchannelmixer=rr=0.935:gg=0.94:bb=0.922,eq=saturation=0.9,scale=1920:1080:flags=lanczos" \
  "$SRC/images/warehouse-wide-v2-graded-1920.png"

# 2. 시험 영상 후처리
#    HeyGen 출력은 1890x1080(가로로 1.6% 눌림) + 거의 무음인 오디오 트랙.
#    오디오를 지우고 1920x1080으로 되돌린다.
ffmpeg -v error -y -i "$SRC/video/m1-test-5s-raw.mp4" -an \
  -vf "scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p" \
  -c:v libx264 -preset slow -crf 16 -movflags +faststart \
  "$SRC/video/m1-test-5s-1920.mp4"

# 3. 4초의 컷 미리 보기: 보정한 전경 4초 → 시험 영상
ffmpeg -v error -y -loop 1 -framerate 24 -t 4 -i "$SRC/images/warehouse-wide-v2-graded-1920.png" \
  -i "$SRC/video/m1-test-5s-1920.mp4" \
  -filter_complex "[0:v]format=yuv420p,setsar=1[w];[1:v]format=yuv420p,setsar=1[c];[w][c]concat=n=2:v=1:a=0" \
  -c:v libx264 -preset slow -crf 18 -movflags +faststart "$OUT/cut-preview.mp4"

# 4. 루프 미리 보기: 그대로 세 번 이은 것과, 이음매에 0.33초 디졸브를 넣은 것
ffmpeg -v error -y -stream_loop 2 -i "$SRC/video/m1-test-5s-1920.mp4" \
  -c:v libx264 -preset slow -crf 18 -movflags +faststart "$OUT/loop-preview-hard.mp4"
ffmpeg -v error -y -i "$SRC/video/m1-test-5s-1920.mp4" -i "$SRC/video/m1-test-5s-1920.mp4" -i "$SRC/video/m1-test-5s-1920.mp4" \
  -filter_complex "[0:v][1:v]xfade=transition=fade:duration=0.33:offset=4.837[x1];[x1][2:v]xfade=transition=fade:duration=0.33:offset=9.344[out]" \
  -map "[out]" -c:v libx264 -preset slow -crf 18 -movflags +faststart "$OUT/loop-preview-xfade.mp4"

echo "done"
