// ⑦ 1주차 결산의 문구(계획서 1.2, 3.4). 정적 스타일 프레임용. Codex 검토로 다듬었다(부록 H).

export const settlementCopy = {
  week: '첫 번째 주 결산',
  summary: (price: string, sold: number) => `개당 ${price}원에 ${sold}개가 팔렸다.`,
  profitTitle: '이번 주 손익',
  revenue: '매출',
  // 비용은 양수로 적는다(인주는 음수 금액에만). 대신 무엇을 빼는지 한 번 밝히고 항목을 들여쓴다
  costsGroup: '매출에서 뺄 비용',
  costs: {
    costOfSold: '팔린 상품의 원가',
    shipping: '포장·배송비',
    fixedCost: '고정비',
  },
  profit: '주간 이익',
  cashTitle: '이번 주 현금',
  cashIn: '들어온 돈',
  cashInDetail: '매출',
  cashOut: '나간 돈',
  cashOutDetail: '포장·배송비, 고정비',
  cashChange: '늘어난 현금',
  // 현금과 이익이 왜 다른지 소희가 떠올린다(팔린 물건값은 들여올 때 치렀다). 답이 아니라
  // 다음 결정(발주, 2주차)의 재료다(계획서 3.2). '두 주를 조금 넘기겠다'는 남은 재고 ÷ 이번 주 판매량이 2~3주일 때의 말
  thought: (sold: number, left: number) =>
    `이번에 판 ${sold}개는 들여올 때 이미 값을 치렀다.\n이 속도면 남은 ${left}개로 두 주를 조금 넘기겠다.`,
} as const
