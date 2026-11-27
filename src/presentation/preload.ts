// 시작 버튼은 영상, 이미지, 서체가 모두 준비된 뒤에 켠다(계획서 8.4).
// 영상은 통째로 받아 두어 재생 중에 버퍼링으로 멈추지 않게 한다.

import { intro } from '../content/intro.cues'
import { media } from '../content/media'

const IMAGES = [media.warehouse, media.tray, intro.video.poster]

/** 받고, 해독까지 마쳐 둔다. 컷으로 들어오는 사진이 그 프레임에 바로 그려지게(Scene의 decoding="sync"와 함께) */
async function loadImage(src: string): Promise<void> {
  const image = new Image()
  image.src = src
  try {
    await image.decode()
  } catch {
    throw new Error(`이미지를 불러오지 못했습니다: ${src}`)
  }
}

export interface PreloadOptions {
  /** 재생 오류 뒤 다시 받을 때: 브라우저 캐시를 거치지 않는다 */
  fresh?: boolean
}

/** fraction: 영상 내려받기 비율. 전체 크기를 모르면 null */
async function fetchWithProgress(
  url: string,
  onProgress: (fraction: number | null) => void,
  signal: AbortSignal,
  { fresh = false }: PreloadOptions,
) {
  const response = await fetch(url, { signal, cache: fresh ? 'reload' : 'default' })
  if (!response.ok || !response.body) throw new Error(`영상을 불러오지 못했습니다: ${response.status}`)
  const total = Number(response.headers.get('content-length')) || 0
  if (!total) onProgress(null)
  const reader = response.body.getReader()
  const chunks: BlobPart[] = []
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value as BlobPart)
    received += value.byteLength
    if (total) onProgress(Math.min(1, received / total))
  }
  onProgress(1)
  return new Blob(chunks, { type: 'video/mp4' })
}

/**
 * 영상, 이미지, 서체를 모두 받는다. 돌려준 blob URL은 부른 쪽이 소유하고 폐기한다(stage/usePreload.ts).
 * 이미지나 서체가 실패하면 진행 중인 영상 내려받기도 함께 끊는다.
 */
export async function preloadIntro(
  onProgress: (fraction: number | null) => void,
  signal: AbortSignal,
  options: PreloadOptions = {},
) {
  const video = new AbortController()
  const stop = () => video.abort()
  signal.addEventListener('abort', stop, { once: true })
  try {
    const [blob] = await Promise.all([
      fetchWithProgress(intro.video.src, onProgress, video.signal, options),
      Promise.all(IMAGES.map(loadImage)),
      document.fonts.load('400 32px "MaruBuri"', '오늘부터 여기가 내 가게다.'),
      // 쓰는 굵기 셋을 모두 받는다: 본문 400, 라벨과 장부 숫자 500, 상품 이름과 확정 금액 600
      ...[400, 500, 600].map((weight) => document.fonts.load(`${weight} 24px "Pretendard"`, '비즈니스 운영 시뮬레이션 재고 가용 현금 0123456789')),
    ])
    // 이미지와 서체는 취소 신호를 듣지 않는다. 기다리는 사이에 취소됐으면 URL을 만들지 않는다
    signal.throwIfAborted()
    return { videoUrl: URL.createObjectURL(blob) }
  } catch (error) {
    stop()
    throw error
  } finally {
    signal.removeEventListener('abort', stop)
  }
}
