import { useEffect, useRef, useState } from 'react'
import { intro } from '../content/intro.cues'

/** 시계가 읽는 영상의 두 값. 단위 테스트에서는 가짜 객체를 넘긴다 */
export interface VideoLike {
  readonly currentTime: number
  readonly ended: boolean
}

export interface ClockState {
  time: number
  videoStarted: boolean
  handedOff: boolean
}

export const initialClock: ClockState = { time: 0, videoStarted: false, handedOff: false }

/** 영상이 시계 노릇을 하는 동안: 시작했고, 끝나지 않았고, 마지막 프레임 전 */
function videoIsClock(state: ClockState, video: VideoLike): boolean {
  return state.videoStarted && !video.ended && video.currentTime < intro.video.length - 0.02
}

/**
 * 한 프레임만큼 시계를 진행한다. 순수 함수라 단위 테스트할 수 있다(tools/test.mjs).
 * - 0~4초는 경과 시간으로 흐른다.
 * - 영상이 재생되는 동안에는 영상의 currentTime이 시계다. 영상이 멈추면 화면도 멈춘다.
 * - 영상이 끝나면 그 뒤는 다시 경과 시간으로 흐르되, 영상이 끝난 지점보다 앞설 수 없다.
 *   탭을 숨긴 사이에 영상이 끝났다면 돌아온 첫 프레임에 그 지점(26초 영상이면 30초)으로 간다.
 */
export function stepClock(state: ClockState, dt: number, video: VideoLike | null) {
  if (state.handedOff) return { state, startVideo: false, handoff: false }
  let time: number
  if (video && videoIsClock(state, video)) {
    time = intro.video.startsAt + video.currentTime
  } else {
    time = state.time + dt
    if (state.videoStarted && video) time = Math.max(time, intro.video.startsAt + video.currentTime)
  }
  let videoStarted = state.videoStarted
  let startVideo = false
  if (!videoStarted && time >= intro.video.startsAt && video) {
    videoStarted = true
    time = intro.video.startsAt
    startVideo = true
  }
  if (time >= intro.handoff) {
    return { state: { time: intro.handoff, videoStarted, handedOff: true }, startVideo, handoff: true }
  }
  return { state: { time, videoStarted, handedOff: false }, startVideo, handoff: false }
}

/**
 * 탭으로 돌아왔을 때 영상을 다시 재생해야 하는가.
 * 이미 끝난 영상에 play()를 부르면 처음부터 다시 재생되므로 부르지 않는다.
 */
export function shouldResumeVideo(state: ClockState, video: VideoLike | null): boolean {
  return !state.handedOff && video !== null && videoIsClock(state, video)
}

interface ClockOptions {
  running: boolean
  getVideo: () => HTMLVideoElement | null
  /** 개발용 배속. 실제 재생에서는 1 */
  speed: number
  onHandoff: () => void
  onVideoError: () => void
}

/**
 * 도입부의 하나뿐인 시계(계획서 8.4). setTimeout을 여러 개 걸어 맞추지 않는다.
 * 다른 탭으로 가면 시계와 영상을 함께 멈춘다. 첫 4초도 마찬가지다.
 * 회차마다 새로 마운트되므로(Player의 IntroRun) 첫 렌더부터 0초다.
 */
export function useIntroClock({ running, getVideo, speed, onHandoff, onVideoError }: ClockOptions): number {
  const [t, setT] = useState(0)
  const handoffRef = useRef(onHandoff)
  const videoErrorRef = useRef(onVideoError)

  useEffect(() => {
    handoffRef.current = onHandoff
    videoErrorRef.current = onVideoError
  })

  useEffect(() => {
    if (!running) return
    let disposed = false
    let frame = 0
    let state = initialClock
    let last = performance.now()
    let hidden = document.visibilityState === 'hidden'

    const playVideo = (video: HTMLVideoElement) => {
      video.playbackRate = speed
      video.play().catch((error: unknown) => {
        // 회차가 끝난 뒤 늦게 도착한 실패나, pause()가 끊은 재생은 실패가 아니다
        if (disposed) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        videoErrorRef.current()
      })
    }

    // 영상 해독기를 미리 데운다. 창고 전경 아래(보이지 않는 상태)에서 잠깐 재생했다가 0초로 되감아 두면
    // 4초에 play()를 부를 때 바로 시작한다. 그러지 않으면 시작 지연만큼 30초가 늘어난다.
    // 숨은 탭에서 시작했다면(다시 받기가 숨은 동안 끝난 경우) 돌아올 때 데운다.
    let warmed = false
    const warmUp = () => {
      const video = getVideo()
      if (warmed || !video || state.videoStarted) return
      warmed = true
      video
        .play()
        .then(() => {
          if (disposed || state.videoStarted) return
          video.pause()
          video.currentTime = 0
        })
        .catch(() => {})
    }
    if (!hidden) warmUp()

    const onVisibility = () => {
      hidden = document.visibilityState === 'hidden'
      const video = getVideo()
      if (hidden) {
        video?.pause()
      } else {
        last = performance.now()
        warmUp()
        if (video && shouldResumeVideo(state, video)) playVideo(video)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    const tick = (now: number) => {
      if (!hidden) {
        const video = getVideo()
        const step = stepClock(state, ((now - last) / 1000) * speed, video)
        state = step.state
        if (step.startVideo && video) {
          // 예열이 탭 숨김으로 끊겼다면 0초가 아닌 곳에 멈춰 있을 수 있다
          if (video.currentTime > 0) video.currentTime = 0
          playVideo(video)
        }
        setT(state.time)
        if (step.handoff) {
          handoffRef.current()
          return
        }
      }
      last = now
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [running, getVideo, speed])

  return t
}
