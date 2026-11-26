import { useEffect, useRef } from 'react'
import { decisionCopy } from '../content/decision.ko'
import { intro } from '../content/intro.cues'
import { media } from '../content/media'
import { Assets } from './Assets'
import { NameTag } from './NameTag'
import { Thought } from './Thought'

interface TextPathProps {
  onDone: () => void
  /** 글로 진행을 누르면 그 버튼이 사라지므로 초점을 이 면의 제목으로 옮긴다 */
  focusOnMount?: boolean
}

/**
 * 영상을 볼 수 없을 때: 소희의 인사, 재고, 현금, 첫 질문을 글로 읽고
 * 같은 미선택 가격 화면으로 간다(계획서 8.4).
 */
export function TextPath({ onDone, focusOnMount = false }: TextPathProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (focusOnMount) headingRef.current?.focus()
  }, [focusOnMount])

  return (
    <>
      <img
        className="left-page-image text-path-image"
        src={media.warehouse}
        alt="작은 창고 겸 사무실. 철제 선반에 상자가 있고, 책상 앞에 소희가 서 있다."
      />
      <section className="right-page text-path">
        <h2 className="label text-path-heading" ref={headingRef} tabIndex={-1}>
          {decisionCopy.week}
        </h2>
        <div className="text-path-body">
          <NameTag />
          {intro.thoughts.map((line) => (
            <Thought key={line.text} text={line.text} />
          ))}
          <button type="button" className="button primary" onClick={onDone}>
            판매가 정하기
          </button>
        </div>
        <Assets inventory cash />
      </section>
    </>
  )
}
