// 스타일 프레임(계획서 9장 M2·M3). 따로 만든 목업이 아니라 실제 컴포넌트를 고정된 상태로 그린다.
// M2의 비교안(시작 화면 3안, 생각 28/44, Plex)은 docs/frames/m2-review/에 기록으로 남았다.

import type { DecisionProps } from '../ui/DecisionPage'
import type { LoadStatus } from '../ui/StartScreen'

export interface FrameDef {
  id: string
  title: string
  /** 도입부 시간(초) */
  t?: number
  start?: { status: LoadStatus; progress?: number }
  decision?: DecisionProps
  textPath?: boolean
  playbackError?: boolean
  /** ⑦ 1주차 결산(정적): 판매가와 그 주의 판매량 */
  settlement?: { price: number; sold: number }
  /** 재생 중에만 보이는 건너뛰기를 함께 그린다 */
  skip?: boolean
}

export const frames: FrameDef[] = [
  { id: '01-start', title: '① 시작 화면', start: { status: 'ready' } },
  { id: '01-start-loading', title: '① 준비 중 — 진행선 40%', start: { status: 'loading', progress: 0.4 } },
  { id: '01-start-error', title: '① 불러오기 실패', start: { status: 'error' } },
  { id: '02-warehouse', title: '② 창고 전경 · 2.0초', t: 2.0, skip: true },
  { id: '03-sohee', title: '③ 소희와 첫 생각 · 6.0초', t: 6.0, skip: true },
  { id: '04-transition', title: '풀블리드 → 스프레드 전환 중 · 9.95초', t: 9.95, skip: true },
  { id: '04-spread', title: '④ 스프레드와 자산 · 13.0초', t: 13.0, skip: true },
  { id: '04-spread-late', title: '④ 마지막 생각 · 27.0초', t: 27.0, skip: true },
  { id: '04-playback-error', title: '재생 실패 · 13.0초', t: 13.0, playbackError: true },
  { id: '05-decision', title: '⑤ 첫 결정 — 미선택', decision: { selected: null } },
  { id: '05-decision-selected', title: '⑤ 첫 결정 — 29,000원 선택', decision: { selected: 29_000 } },
  { id: '06-confirmed', title: '⑥ 확정', decision: { selected: 29_000, confirmedPrice: 29_000 } },
  { id: '07-text-path', title: '글로 진행', textPath: true },
  // 계획서 1.2: 여유가 있으면 넣는 것. 시뮬레이션 없이 장부 디자인만 본다. 판매량은 3.4의 예(29,000원에 24개)
  { id: '08-settlement', title: '⑦ 1주차 결산(정적) — 29,000원에 24개', settlement: { price: 29_000, sold: 24 } },
]
