/**
 * 소희의 생각. 마루 부리로 쓰는 1인칭 혼잣말(계획서 4.2, 5.3).
 * 도입부에서는 Scene의 라이브 영역 하나가 읽어 주므로 보이는 글은 접근성 트리에서 뺀다(ariaHidden).
 */
export function Thought({ text, ariaHidden = false }: { text: string; ariaHidden?: boolean }) {
  return (
    <p className="thought" aria-hidden={ariaHidden || undefined}>
      {text}
    </p>
  )
}
