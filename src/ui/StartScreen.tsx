import { useEffect, useRef } from 'react'

export type LoadStatus = 'loading' | 'ready' | 'error'

interface StartScreenProps {
  status?: LoadStatus
  /** 영상 내려받기 비율(0~1). 전체 크기를 모르면 null */
  progress?: number | null
  /**
   * 사용자가 처음부터 다시 보기나 다시 시도로 이 화면에 왔을 때: 누른 버튼이 사라지므로
   * 준비되면 시작하기에, 실패하면 다시 시도에 초점을 둔다
   */
  focusAction?: boolean
  onStart?: () => void
  onRetry?: () => void
  onReadAsText?: () => void
}

/**
 * 시작 화면이 곧 제목이다(계획서 4.1). 글은 나중에 장부가 놓일 오른쪽 면 자리에 둔다(M2 사용자 선택).
 * 소리는 이 버튼을 누른 뒤에만 낸다.
 */
export function StartScreen({
  status = 'ready',
  progress = 1,
  focusAction = false,
  onStart,
  onRetry,
  onReadAsText,
}: StartScreenProps) {
  const startRef = useRef<HTMLButtonElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!focusAction) return
    if (status === 'ready') startRef.current?.focus()
    if (status === 'error') retryRef.current?.focus()
  }, [focusAction, status])

  // 비율은 영상을 받는 동안에만 알린다. 크기를 모르거나, 영상을 다 받고 이미지와 서체를 기다리는 동안은
  // 값이 정해지지 않은 진행이다
  const downloading = progress !== null && progress < 1

  return (
    <div className="start">
      <div className="start-block">
        <h1 className="title">비즈니스 운영 시뮬레이션</h1>
        <p className="subtitle">작은 온라인 상점을 키우는 6주</p>
        <div className="start-action">
          {status === 'ready' && (
            <button type="button" className="button primary start-button" ref={startRef} onClick={onStart}>
              시작하기
            </button>
          )}
          {status === 'loading' && (
            <div
              className="loading-line"
              role="progressbar"
              aria-label={downloading ? '영상 내려받는 중' : '준비하는 중'}
              aria-valuemin={downloading ? 0 : undefined}
              aria-valuemax={downloading ? 100 : undefined}
              aria-valuenow={downloading ? Math.round(progress * 100) : undefined}
            >
              <span style={{ transform: `scaleX(${progress ?? 0})` }} />
            </div>
          )}
          {status === 'error' && (
            <div className="load-error">
              <p role="alert">
                영상을 불러오지 못했습니다.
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
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
