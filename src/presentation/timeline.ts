// 시간 t에서 화면이 어떤 상태인지 계산한다. 무엇을 실행할지가 아니라 지금의 상태를 돌려주므로
// 건너뛰기, 다시 보기, 임의 시점 확인이 같은 결과를 낸다(계획서 8.3).

import { intro } from '../content/intro.cues'
import { easeSpread } from './bezier'

export type Shot = 'warehouse' | 'sohee' | 'decision'

export interface IntroState {
  t: number
  shot: Shot
  /** 0이면 풀블리드, 1이면 스프레드 */
  spread: number
  nameTag: boolean
  thought: string | null
  inventory: boolean
  cash: boolean
  /** 영상 안의 시간(초). 영상이 화면에 없으면 null */
  videoTime: number | null
}

export interface StateOptions {
  /** 모션 줄이기: 스프레드를 즉시 바꾼다. 정보의 순서는 그대로다(계획서 5.5) */
  reducedMotion?: boolean
}

export function stateAt(t: number, { reducedMotion = false }: StateOptions = {}): IntroState {
  if (t >= intro.handoff) {
    return {
      t,
      shot: 'decision',
      spread: 1,
      nameTag: false,
      thought: null,
      inventory: true,
      cash: true,
      videoTime: null,
    }
  }

  const shot: Shot = t >= intro.video.startsAt ? 'sohee' : 'warehouse'
  const { from, to } = intro.spread
  const progress = Math.min(1, Math.max(0, (t - from) / (to - from)))
  const spread = reducedMotion ? (t >= from ? 1 : 0) : easeSpread(progress)

  return {
    t,
    shot,
    spread,
    nameTag: t >= intro.nameTag.from && t < intro.nameTag.to,
    thought: intro.thoughts.find((line) => t >= line.from && t < line.to)?.text ?? null,
    inventory: t >= intro.reveals.inventory,
    cash: t >= intro.reveals.cash,
    videoTime: shot === 'sohee' ? Math.min(intro.video.length, t - intro.video.startsAt) : null,
  }
}
