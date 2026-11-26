import { useEffect, useRef, type Ref } from 'react'
import { intro } from '../content/intro.cues'

/** 재생용. 시계(useIntroClock)가 ref로 재생과 일시정지를 맡는다. 소리는 없다. */
export function SoheePlayer({ ref, src, onError }: { ref?: Ref<HTMLVideoElement>; src: string; onError: () => void }) {
  return (
    <video
      ref={ref}
      className="plate"
      src={src}
      poster={intro.video.poster}
      muted
      playsInline
      preload="auto"
      aria-hidden="true"
      onError={onError}
    />
  )
}

/** 스타일 프레임과 개발 도구용. 지정한 시간에 멈춰 둔다. */
export function SoheeStill({ time }: { time: number }) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    video.dataset.ready = 'false'
    const seek = () => {
      video.addEventListener(
        'seeked',
        () => {
          video.dataset.ready = 'true'
        },
        { once: true },
      )
      const end = (Number.isFinite(video.duration) ? video.duration : intro.video.length) - 0.05
      video.currentTime = Math.max(0, Math.min(time, end))
    }
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) seek()
    else video.addEventListener('loadedmetadata', seek, { once: true })
  }, [time])

  return (
    <video
      ref={ref}
      className="plate"
      src={intro.video.src}
      poster={intro.video.poster}
      muted
      playsInline
      preload="auto"
      aria-hidden="true"
    />
  )
}
