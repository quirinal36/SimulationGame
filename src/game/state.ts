// 게임 상태(계획서 8.2). 연출 상태(지금 어떤 화면인가)와 섞지 않는다.
// 이번 초안에서 바뀌는 값은 확정한 판매가 하나뿐이다. 현금과 재고는 시작값 그대로다.

import { PRICE_OPTIONS, START_CASH, START_INVENTORY } from './price'

export interface GameState {
  week: number
  cash: number
  inventory: number
  /** 이번 주 판매가. 확정하기 전에는 null */
  price: number | null
}

export const initialGame: GameState = {
  week: 1,
  cash: START_CASH,
  inventory: START_INVENTORY,
  price: null,
}

/** 판매가 확정. 가격만 기록하고 현금과 재고는 건드리지 않는다(계획서 4.3) */
export function confirmPrice(state: GameState, price: number): GameState {
  if (!(PRICE_OPTIONS as readonly number[]).includes(price)) {
    throw new RangeError(`선택지에 없는 판매가: ${price}`)
  }
  return { ...state, price }
}
