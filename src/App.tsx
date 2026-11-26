import { useEffect, type ReactNode } from 'react'
import { intro } from './content/intro.cues'
import { media } from './content/media'
import { frames, type FrameDef } from './dev/frames'
import { FramesIndex } from './dev/FramesIndex'
import { Scrubber } from './dev/Scrubber'
import { START_CASH, START_INVENTORY } from './game/price'
import { settleWeek } from './game/settlement'
import { stateAt } from './presentation/timeline'
import { Player } from './stage/Player'
import { Scene } from './stage/Scene'
import { Stage } from './stage/Stage'
import { PlaybackError } from './ui/PlaybackError'
import { SettlementPage } from './ui/SettlementPage'
import { StartScreen } from './ui/StartScreen'
import { TextPath } from './ui/TextPath'

const noop = () => {}

/** 서체와 영상이 모두 준비되면 window.__frameReady를 켠다. 캡처 스크립트가 이 신호를 기다린다. */
function useFrameReady() {
  useEffect(() => {
    let cancelled = false
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const wait = async () => {
      await nextFrame()
      await document.fonts.ready
      const videos = () => Array.from(document.querySelectorAll('video'))
      while (!cancelled && videos().some((v) => v.dataset.ready !== 'true')) {
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
      await nextFrame()
      if (!cancelled) window.__frameReady = true
    }
    void wait()
    return () => {
      cancelled = true
    }
  }, [])
}

function FrameView({ def }: { def: FrameDef }) {
  useFrameReady()
  let content: ReactNode
  if (def.start) {
    content = <StartScreen status={def.start.status} progress={def.start.progress} />
  } else if (def.textPath) {
    content = <TextPath onDone={noop} />
  } else if (def.settlement) {
    const result = settleWeek(def.settlement.price, def.settlement.sold)
    content = (
      <>
        <img
          className="left-page-image settlement-image"
          src={media.warehouse}
          alt="창고의 철제 선반. 상자가 놓여 있다."
        />
        <section className="right-page">
          <SettlementPage
            result={result}
            inventory={START_INVENTORY - result.sold}
            cash={START_CASH + result.cashChange}
          />
        </section>
      </>
    )
  } else {
    const t = def.decision ? intro.handoff : (def.t ?? 0)
    content = (
      <>
        <Scene state={stateAt(t)} decision={def.decision} />
        {def.skip && (
          <button type="button" className="text-button skip">
            건너뛰기
          </button>
        )}
        {def.playbackError && <PlaybackError onRetry={noop} onReadAsText={noop} />}
      </>
    )
  }
  return <Stage>{content}</Stage>
}

export function App() {
  // 개발 도구는 개발 서버에서만 쓴다: ?frames, ?frame=, ?scrub, ?t=
  if (import.meta.env.DEV) {
    const params = new URLSearchParams(window.location.search)
    if (params.has('frames')) return <FramesIndex />
    const frameId = params.get('frame')
    const def = frameId ? frames.find((f) => f.id === frameId) : undefined
    if (def) return <FrameView def={def} />
    if (params.has('scrub')) return <Scrubber />
    const t = params.get('t')
    if (t !== null && Number.isFinite(Number(t))) {
      return (
        <Stage>
          <Scene state={stateAt(Number(t))} />
        </Stage>
      )
    }
  }
  return <Player />
}
