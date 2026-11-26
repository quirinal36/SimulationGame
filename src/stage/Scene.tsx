import type { Ref } from 'react'
import { decisionCopy } from '../content/decision.ko'
import { media } from '../content/media'
import type { IntroState } from '../presentation/timeline'
import { Assets } from '../ui/Assets'
import { DecisionPage, type DecisionProps } from '../ui/DecisionPage'
import { NameTag } from '../ui/NameTag'
import { SoheePlayer, SoheeStill } from '../ui/SoheeVideo'
import { Thought } from '../ui/Thought'

const SPREAD_SHIFT = 500 // 스프레드에서 영상을 왼쪽으로 옮기는 거리(설계 px)
const RIGHT_PAGE = 864 // 오른쪽 장부면의 폭(설계 px)

/** 재생 중이면 시계가 다루는 영상을 넘긴다. 없으면 state.videoTime에 멈춘 영상을 그린다. */
export interface SceneVideo {
  ref: Ref<HTMLVideoElement>
  src: string
  onError: () => void
}

interface SceneProps {
  state: IntroState
  video?: SceneVideo
  decision?: DecisionProps
}

/** 도입부의 한 순간을 그린다. 상태는 timeline.stateAt()이 계산한다. */
export function Scene({ state, video, decision }: SceneProps) {
  const p = state.spread
  const inIntro = state.shot !== 'decision'

  return (
    <>
      {/* 영상은 처음부터 창고 전경 아래에 깔아 첫 프레임을 그려 둔다. 4초에 전경을 걷는다(계획서 8.4) */}
      {inIntro && (
        <div className="left-plate" style={{ transform: `translateX(calc(${-SPREAD_SHIFT * p} * var(--u)))` }}>
          {video ? (
            <SoheePlayer ref={video.ref} src={video.src} onError={video.onError} />
          ) : (
            <SoheeStill time={state.videoTime ?? 0} />
          )}
        </div>
      )}

      {/* 컷으로 들어오는 두 사진은 같은 프레임에 그려지도록 동기 해독한다(선로딩해 둔 파일이다).
          비동기면 한 프레임 동안 종이나 아래의 영상이 비칠 수 있다 */}
      {state.shot === 'warehouse' && (
        <img className="plate warehouse" src={media.warehouse} alt="" decoding="sync" />
      )}

      {state.shot === 'sohee' && p === 0 && (
        <div className="wall-text">
          {state.nameTag && <NameTag />}
          {state.thought && <Thought text={state.thought} ariaHidden />}
        </div>
      )}

      {state.shot === 'decision' && (
        <img
          className="left-page-image"
          src={media.tray}
          alt="책상 위에 놓인 알루미늄 데스크 트레이"
          decoding="sync"
        />
      )}

      {(state.shot === 'decision' || p > 0) && (
        <section
          className="right-page"
          style={{ transform: `translateX(calc(${RIGHT_PAGE * (1 - p)} * var(--u)))` }}
        >
          {state.shot === 'decision' ? (
            <DecisionPage {...decision} />
          ) : (
            <>
              {/* 결정 화면과 같은 장부의 첫 장. 머리에는 주차, 아래에는 생각과 자산이 함께 놓인다 */}
              <p className="label page-week" data-shown={p === 1} aria-hidden={p === 1 ? undefined : true}>
                {decisionCopy.week}
              </p>
              <div className="page-foot">
                {p === 1 && state.thought && <Thought text={state.thought} ariaHidden />}
                <Assets inventory={state.inventory} cash={state.cash} />
              </div>
            </>
          )}
        </section>
      )}

      {/* 도입부의 생각은 이 라이브 영역 하나로 읽힌다. 요소는 그대로 두고 내용만 갈아 끼워
          보조 기술이 문장의 변화를 놓치지 않게 한다 */}
      {inIntro && (
        <p className="visually-hidden" aria-live="polite">
          {state.thought ?? ''}
        </p>
      )}
    </>
  )
}
