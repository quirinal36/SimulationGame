// 게임 상태와 규칙. 이번 초안에서 계산하는 것은 개당 이익과 고정비를 채우는 판매량뿐이다(계획서 1.1).

export const UNIT_COST = 15_000
export const SHIPPING_PER_UNIT = 3_000
export const WEEKLY_FIXED_COST = 100_000
export const START_CASH = 2_400_000
export const START_INVENTORY = 80
export const PRICE_OPTIONS = [24_000, 29_000, 34_000] as const

/** 판매가에서 매입 원가와 포장·배송을 뺀 금액. 고정비는 빼기 전이다. */
export function unitProfit(price: number): number {
  return price - UNIT_COST - SHIPPING_PER_UNIT
}

/** 그 가격에서 이번 주 고정비를 채우려면 팔아야 하는 개수(올림). */
export function unitsToCoverFixedCost(price: number): number {
  return Math.ceil(WEEKLY_FIXED_COST / unitProfit(price))
}
