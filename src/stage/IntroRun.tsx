import { useCallback, useRef, useState } from 'react'
import { useIntroClock } from '../presentation/clock'
import { stateAt } from '../presentation/timeline'
import { PlaybackError } from '../ui/PlaybackError'
import { Scene } from './Scene'

/** 개발 중에만: ?speed=8 로 도입부를 빨리 돌린다(브라우저 테스트용). 회차마다 다시 읽는다 */
function devSpeed(): number {
  if (!import.meta.env.DEV) return 1
  return Number(new URLSearchParams(window.location.search).get('speed')) || 1
}

interface IntroRunProps {
  videoUrl: string
  reducedMotion: boolean
  onHandoff: () => void
  onSkip: () => void
  onVideoError: () => void
  onRetry: () => void
  onReadAsText: () => void
}

/**
 * 도입부 한 회차. Player가 회차마다 key를 바꿔 새로 마운트하므로 시계, 영상 요소, 실패 상태가
 * 첫 렌더부터 새것이다. 이전 회차의 30초가 한 프레임도 그려지지 않고, 새 영상의 예열도 매번 실행된다.
 */
export function IntroRun({
  videoUrl,
  reducedMotion,
  onHandoff,
  onSkip,
  onVideoError,
  onRetry,
  onReadAsText,
}: IntroRunProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const getVideo = useCallback(() => videoRef.current, [])
  const [speed] = useState(devSpeed)
  const [failed, setFailed] = useState(false)
  const failedRef = useRef(false)

  // 재생 거부와 영상 요소의 오류가 둘 다 올 수 있다. 한 번만 처리한다
  const fail = useCallback(() => {
    if (failedRef.current) return
    failedRef.current = true
    videoRef.current?.pause()
    setFailed(true)
    onVideoError()
  }, [onVideoError])

  const t = useIntroClock({ running: !failed, getVideo, speed, onHandoff, onVideoError: fail })

  const skip = () => {
    videoRef.current?.pause()
    onSkip()
  }

  return (
    <>
      {/* 재생 오류를 띄운 동안 뒤의 장면은 읽기 순서와 초점에서 뺀다 */}
      <div className="run" inert={failed}>
        <Scene state={stateAt(t, { reducedMotion })} video={{ ref: videoRef, src: videoUrl, onError: fail }} />
      </div>
      {/* 시작 화면의 종이에서 창고 전경이 떠오른다(400ms). 전경 아래에서 예열하는 영상은 비치지 않는다 */}
      <div className="veil" aria-hidden="true" />
      {failed ? (
        <PlaybackError onRetry={onRetry} onReadAsText={onReadAsText} focusOnMount />
      ) : (
        <button type="button" className="text-button skip" onClick={skip}>
          건너뛰기
        </button>
      )}
    </>
  )
}
