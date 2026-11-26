import { useEffect, useRef, useState } from 'react'
import { intro } from '../content/intro.cues'
import { confirmPrice, initialGame } from '../game/state'
import { playConfirmClick } from '../presentation/audio'
import { stateAt } from '../presentation/timeline'
import { StartScreen } from '../ui/StartScreen'
import { TextPath } from '../ui/TextPath'
import { IntroRun } from './IntroRun'
import { Scene } from './Scene'
import { Stage } from './Stage'
import { useAudioSession } from './useAudioSession'
import { usePreload } from './usePreload'

type Phase = 'start' | 'intro' | 'decision' | 'text'

function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setReduced(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return reduced
}

/**
 * 시작 화면 → 30초 도입 → 첫 결정. 건너뛰기, 글로 진행, 다시 시도, 처음부터 다시 보기를 다룬다.
 * 화면의 흐름(phase)과 게임 상태(game)를 따로 둔다(계획서 8.2).
 */
export function Player() {
  const reducedMotion = usePrefersReducedMotion()
  const preload = usePreload()
  const { open: openAudio, quiet: quietAudio } = useAudioSession()
  const [phase, setPhase] = useState<Phase>('start')
  const [run, setRun] = useState(0)
  const [game, setGame] = useState(initialGame)
  /** 사용자가 시작 화면으로 돌아왔거나 다시 시도했으면, 준비되면 시작하기에, 실패하면 다시 시도에 초점을 둔다 */
  const [focusAction, setFocusAction] = useState(false)
  /** 받아 둔 영상이 재생에 실패했는가. 그러면 다음에 시작하기 전에 새로 받는다 */
  const videoFailed = useRef(false)

  const start = () => {
    setRun((n) => n + 1)
    setPhase('intro')
    openAudio(true)
  }

  // 30초에 결정 화면으로. 실내음은 이어진다(계획서 4.1)
  const handoff = () => setPhase('decision')

  // 건너뛰면 실내음을 정리한다(계획서 8.4). 확정 클릭음을 위해 장치는 열어 둔다
  const skip = () => {
    quietAudio()
    setPhase('decision')
  }

  /** 시작 화면에서 불러오기에 실패했을 때 */
  const retryLoad = () => {
    setFocusAction(true)
    void preload.load()
  }

  const videoError = () => {
    videoFailed.current = true
    quietAudio()
  }

  /** 받아 둔 영상을 버리고 브라우저 캐시를 거치지 않고 새로 받는다 */
  const reloadVideo = () => {
    videoFailed.current = false
    return preload.load({ fresh: true })
  }

  /** 재생 중 오류에서 다시 시도: 새로 받은 뒤 새 회차를 바로 시작한다 */
  const retryPlayback = () => {
    quietAudio()
    setFocusAction(true)
    setPhase('start')
    void reloadVideo().then((url) => {
      if (url) start()
    })
  }

  const readAsText = () => {
    quietAudio()
    openAudio(false)
    setPhase('text')
  }

  const confirm = (price: number) => {
    playConfirmClick()
    setGame((state) => confirmPrice(state, price))
  }

  const restart = () => {
    quietAudio()
    setGame(initialGame)
    setFocusAction(true)
    setPhase('start')
    // 재생 오류 뒤 글로 진행해 여기까지 왔다면, 실패한 영상을 다시 쓰지 않는다
    if (videoFailed.current) void reloadVideo()
  }

  if (phase === 'text') {
    return (
      <Stage>
        <TextPath focusOnMount onDone={() => setPhase('decision')} />
      </Stage>
    )
  }

  if (phase === 'decision') {
    return (
      <Stage>
        <Scene
          state={stateAt(intro.handoff)}
          decision={{ confirmedPrice: game.price, onConfirm: confirm, onRestart: restart, focusOnMount: true }}
        />
      </Stage>
    )
  }

  if (phase === 'intro' && preload.videoUrl) {
    return (
      <Stage>
        <IntroRun
          key={run}
          videoUrl={preload.videoUrl}
          reducedMotion={reducedMotion}
          onHandoff={handoff}
          onSkip={skip}
          onVideoError={videoError}
          onRetry={retryPlayback}
          onReadAsText={readAsText}
        />
      </Stage>
    )
  }

  return (
    <Stage>
      <StartScreen
        status={preload.status}
        progress={preload.progress}
        focusAction={focusAction}
        onStart={start}
        onRetry={retryLoad}
        onReadAsText={readAsText}
      />
    </Stage>
  )
}
