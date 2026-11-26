const numberFormat = new Intl.NumberFormat('ko-KR')

/** 천 단위 쉼표. 음수에는 하이픈 대신 진짜 빼기 부호(−)를 쓴다 */
export const formatNumber = (value: number) => (value < 0 ? `−${numberFormat.format(-value)}` : numberFormat.format(value))

/**
 * 숫자 뒤에 한 단계 작고 옅은 단위를 붙인다(계획서 5.3).
 * 음수 금액은 인주로 적는다(계획서 5.2). 두 번째 잉크는 확정 표시와 음수에만 쓴다.
 */
export function Amount({ value, unit }: { value: number; unit: string }) {
  return (
    <span className="amount" data-negative={value < 0 || undefined}>
      <span className="num">{formatNumber(value)}</span>
      <span className="unit">{unit}</span>
    </span>
  )
}
