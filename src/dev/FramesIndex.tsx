import { useEffect } from 'react'
import { frames } from './frames'

declare global {
  interface Window {
    __frameIds?: string[]
    __frameReady?: boolean
  }
}

/** ?frames — 모든 스타일 프레임을 한 페이지에 작게 나란히 보여 준다. */
export function FramesIndex() {
  useEffect(() => {
    window.__frameIds = frames.map((f) => f.id)
  }, [])

  return (
    <div className="frames-index">
      {frames.map((f) => (
        <figure key={f.id}>
          <div className="frames-thumb">
            <iframe src={`/?frame=${f.id}`} title={f.title} loading="lazy" width={1920} height={1080} />
          </div>
          <figcaption>
            <a href={`/?frame=${f.id}`}>{f.title}</a>
          </figcaption>
        </figure>
      ))}
    </div>
  )
}
