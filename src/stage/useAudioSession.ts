import { useCallback, useEffect, useRef } from 'react'
import { disposeAudio, resumeAudio, startRoomTone, stopRoomTone, suspendAudio, unlockAudio } from '../presentation/audio'

const isHidden = () => document.visibilityState === 'hidden'

/**
 * 소리의 수명(계획서 5.6, 8.4).
 * - 소리 장치는 사용자가 누른 뒤에만 연다. 처음 여는 데 수백 ms가 걸릴 수 있어(이 PC에서 약 0.7초)
 *   첫 장면을 그린 다음으로 미룬다. 이미 열린 장치는 누른 그 자리에서 바로 깨운다(가볍다).
 * - 실내음은 도입부에서 시작해 정상 완주 뒤 결정 화면까지 이어진다.
 *   건너뛰기, 다시 시작, 재생 오류에서는 정리한다. 장치는 확정 클릭음을 위해 열어 둔다.
 * - 다른 탭에서는 어느 화면이든 멈춘다. 미뤄 둔 열기가 숨은 탭에서 실행되면 돌아올 때까지 다시 미룬다.
 * - 플레이어가 사라지면 장치를 닫는다.
 */
export function useAudioSession() {
  const pending = useRef<{ frame: number; timer: number } | null>(null)
  const waitingForVisible = useRef(false)
  const wantsTone = useRef(false)

  const cancelPending = useCallback(() => {
    if (!pending.current) return
    cancelAnimationFrame(pending.current.frame)
    clearTimeout(pending.current.timer)
    pending.current = null
  }, [])

  /** 장치를 열고, 원하면 실내음을 켠다. 탭이 숨어 있으면 돌아올 때 한다 */
  const openNow = useCallback(() => {
    if (isHidden()) {
      waitingForVisible.current = true
      return
    }
    waitingForVisible.current = false
    unlockAudio()
    if (wantsTone.current) startRoomTone()
  }, [])

  /** 사용자 입력 안에서 부른다. tone이면 실내음도 켠다 */
  const open = useCallback(
    (tone: boolean) => {
      wantsTone.current = tone
      if (!isHidden()) resumeAudio()
      if (pending.current) return // 예약한 작업이 실행될 때 wantsTone을 읽는다
      const task = { frame: 0, timer: 0 }
      task.frame = requestAnimationFrame(() => {
        task.timer = window.setTimeout(() => {
          pending.current = null
          openNow()
        }, 0)
      })
      pending.current = task
    },
    [openNow],
  )

  /** 실내음만 끈다. 아직 열리지 않았다면 열릴 때 켜지 않는다 */
  const quiet = useCallback(() => {
    wantsTone.current = false
    stopRoomTone()
  }, [])

  useEffect(() => {
    const onVisibility = () => {
      if (isHidden()) {
        suspendAudio()
        return
      }
      resumeAudio()
      if (waitingForVisible.current) openNow()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      cancelPending()
      waitingForVisible.current = false
      disposeAudio()
    }
  }, [cancelPending, openNow])

  return { open, quiet }
}
