import { useEffect, useRef } from 'react'

interface PlaybackErrorProps {
  onRetry: () => void
  onReadAsText: () => void
  /** 재생 중에 뜨면 다시 시도에 초점을 둔다. 건너뛰기가 사라지며 초점을 잃지 않게 */
  focusOnMount?: boolean
}

/** 재생 중에 영상이 실패했을 때. 빈 화면 대신 다시 시도와 글로 진행하는 길을 준다(계획서 5.7, 8.4). */
export function PlaybackError({ onRetry, onReadAsText, focusOnMount = false }: PlaybackErrorProps) {
  const retryRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (focusOnMount) retryRef.current?.focus()
  }, [focusOnMount])

  return (
    <section className="right-page playback-error">
      <p className="error-text" role="alert">
        영상을 재생하지 못했습니다.
        <br />
        다시 시도하거나 글로 진행할 수 있습니다.
      </p>
      <div className="error-actions">
        <button type="button" className="button primary" ref={retryRef} onClick={onRetry}>
          다시 시도
        </button>
        <button type="button" className="text-button" onClick={onReadAsText}>
          글로 진행
        </button>
      </div>
    </section>
  )
}
