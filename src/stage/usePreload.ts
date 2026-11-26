import { useCallback, useEffect, useRef, useState } from 'react'
import { preloadIntro, type PreloadOptions } from '../presentation/preload'
import type { LoadStatus } from '../ui/StartScreen'

export interface PreloadState {
  status: LoadStatus
  /** 영상 내려받기 비율(0~1). 전체 크기를 모르면 null */
  progress: number | null
  videoUrl: string | null
}

const LOADING: PreloadState = { status: 'loading', progress: 0, videoUrl: null }

/**
 * 도입부 자료를 미리 받는다(계획서 8.4). 진행 중인 요청과 마지막 영상 URL을 이 훅이 소유한다.
 * 다시 받으면 이전 요청을 끊고 이전 URL을 폐기한다. 플레이어가 사라질 때도 마찬가지다.
 * 진행률과 결과는 지금의 요청 것만 반영한다.
 */
export function usePreload() {
  const [state, setState] = useState<PreloadState>(LOADING)
  const request = useRef<AbortController | null>(null)
  const ownedUrl = useRef<string | null>(null)

  const release = useCallback(() => {
    request.current?.abort()
    request.current = null
    if (ownedUrl.current) URL.revokeObjectURL(ownedUrl.current)
    ownedUrl.current = null
  }, [])

  /** 받기를 시작한다. 준비되면 영상 URL을, 실패하거나 취소되면 null을 돌려준다 */
  const load = useCallback(
    (options: PreloadOptions = {}): Promise<string | null> => {
      release()
      const controller = new AbortController()
      request.current = controller
      const isCurrent = () => request.current === controller && !controller.signal.aborted
      setState(LOADING)

      const onProgress = (progress: number | null) => {
        if (isCurrent()) setState((s) => ({ ...s, progress }))
      }
      return preloadIntro(onProgress, controller.signal, options).then(
        ({ videoUrl }) => {
          if (!isCurrent()) {
            URL.revokeObjectURL(videoUrl)
            return null
          }
          request.current = null
          ownedUrl.current = videoUrl
          setState({ status: 'ready', progress: 1, videoUrl })
          return videoUrl
        },
        () => {
          if (!isCurrent()) return null
          request.current = null
          setState({ status: 'error', progress: 0, videoUrl: null })
          return null
        },
      )
    },
    [release],
  )

  useEffect(() => {
    void load()
    return release
  }, [load, release])

  return { ...state, load }
}
