// 첫 결정 화면의 문구(계획서 4.3).

export const decisionCopy = {
  week: '첫 번째 주',
  goal: '6주 안에, 스스로 운영비를 버는 가게로.',
  product: '알루미늄 데스크 트레이',
  // 라벨에 '개당'을 넣어 값 쪽의 작은 단위('원 / 개')를 없앤다
  costs: [
    { label: '개당 매입 원가', value: 15_000 },
    { label: '개당 포장·배송비', value: 3_000 },
  ],
  // 문장마다 줄을 바꾼다. 한 문장이 줄 끝에서 갈리지 않게 한다.
  thought: '값을 올리면 적게 팔아도 고정비를 채울 수 있다.\n대신 주문이 줄지도 모른다.',
  head: { price: '이번 주 판매가', profit: '개당 이익', cover: '고정비를 채우려면' },
  notes: [
    { mark: '1)', text: '원가와 포장·배송을 뺀 금액' },
    { mark: '2)', text: '주간 고정비 100,000원 ÷ 개당 이익, 올림' },
  ],
  confirmIdle: '판매가 확정',
  confirmWith: (price: string) => `${price}원으로 확정`,
  confirmedLabel: '이번 주 판매가',
  confirmedThought: (price: string) => `이번 주는 ${price}원. 주문을 보고 다음 주 가격을 정하자.`,
  mark: '확정',
  end: '초안은 여기까지입니다.',
  restart: '처음부터 다시 보기',
} as const
