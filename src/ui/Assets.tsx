import { START_CASH, START_INVENTORY } from '../game/price'
import { Amount } from './Amount'

interface AssetsProps {
  /** 각 줄이 나타났는가(도입부에서 차례로 나타난다) */
  inventory: boolean
  cash: boolean
  /** 값. 첫 주에는 시작값이고, 결산 뒤에는 그 주의 결과다 */
  inventoryCount?: number
  cashAmount?: number
}

/** 장부의 두 줄. 스프레드, 결정, 확정, 결산 화면에서 같은 자리에 있다(계획서 4.3, 5.1). */
export function Assets({ inventory, cash, inventoryCount = START_INVENTORY, cashAmount = START_CASH }: AssetsProps) {
  return (
    // 구분선은 첫 자산과 함께 나타난다. 전환 중에는 빈 지면만 들어온다(계획서 4.1).
    // 나타나기 전의 줄은 투명할 뿐 아니라 읽히지도 않는다
    <dl className="assets" data-shown={inventory || cash}>
      <div className="asset-row" data-shown={inventory} aria-hidden={inventory ? undefined : true}>
        <dt>재고</dt>
        <dd>
          <Amount value={inventoryCount} unit="개" />
        </dd>
      </div>
      <div className="asset-row" data-shown={cash} aria-hidden={cash ? undefined : true}>
        <dt>가용 현금</dt>
        <dd>
          <Amount value={cashAmount} unit="원" />
        </dd>
      </div>
    </dl>
  )
}
