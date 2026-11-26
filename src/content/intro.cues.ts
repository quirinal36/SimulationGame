// 최종 영상(assets-src/video/sohee-intro-26s-1920.mp4)의 실측으로 보정한 값. M3에서 스크러버로 다시 다듬는다.
// 계획서 4.1, 8.3.

import { media } from './media'

export const intro = {
  duration: 30.0,
  video: {
    src: media.video,
    poster: media.poster,
    startsAt: 4.0,
    length: 26.0,
  },
  nameTag: { from: 4.0, to: 9.6 },
  // 풀블리드 → 스프레드. 9.6초는 소희의 시선이 모니터에 닿는 시점(실측 9.0–9.75초)
  spread: { from: 9.6, to: 10.5 },
  thoughts: [
    { from: 4.0, to: 8.5, text: '오늘부터 여기가 내 가게다.' },
    { from: 10.5, to: 16.5, text: '트레이 80개에 현금 240만 원.' },
    { from: 18.0, to: 23.5, text: '첫 주문이 들어오면 여기서 포장하겠지.' },
    { from: 25.5, to: 30.0, text: '얼마에 내놓을까?' },
  ],
  reveals: { inventory: 11.3, cash: 11.9 },
  handoff: 30.0,
} as const
