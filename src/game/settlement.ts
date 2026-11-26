// 한 주의 결산(계획서 3.4). 이번 초안에서는 ⑦ 1주차 결산의 정적 스타일 프레임만 쓴다(계획서 1.2).
// 수요 계산은 하지 않는다. 판매량은 입력으로 받는다.
//
// 현금과 이익을 구분한다. 팔린 상품의 원가는 이익에서 빠지지만, 그 물건값은 이미 치렀으므로
// 이번 주 현금에서는 빠지지 않는다(발주가 없는 주). 발주는 2주차부터다(계획서 3.3).

import { SHIPPING_PER_UNIT, UNIT_COST, WEEKLY_FIXED_COST } from './price'

export interface WeekResult {
  price: number
  sold: number
  /** 매출 */
  revenue: number
  /** 팔린 상품의 원가 */
  costOfSold: number
  shipping: number
  fixedCost: number
  /** 주간 이익 = 매출 − 팔린 상품의 원가 − 포장·배송 − 고정비 */
  profit: number
  /** 들어온 돈(매출)과 나간 돈(포장·배송, 고정비) */
  cashIn: number
  cashOut: number
  cashChange: number
}

export function settleWeek(price: number, sold: number): WeekResult {
  const revenue = price * sold
  const costOfSold = UNIT_COST * sold
  const shipping = SHIPPING_PER_UNIT * sold
  const fixedCost = WEEKLY_FIXED_COST
  const cashIn = revenue
  const cashOut = shipping + fixedCost
  return {
    price,
    sold,
    revenue,
    costOfSold,
    shipping,
    fixedCost,
    profit: revenue - costOfSold - shipping - fixedCost,
    cashIn,
    cashOut,
    cashChange: cashIn - cashOut,
  }
}

/** 지금 팔리는 속도로 남은 재고가 몇 주를 버티는가 */
export function weeksOfStock(inventory: number, soldPerWeek: number): number {
  return soldPerWeek > 0 ? inventory / soldPerWeek : Infinity
}
