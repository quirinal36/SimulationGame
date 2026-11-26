import { settlementCopy as copy } from '../content/settlement.ko'
import { SHIPPING_PER_UNIT, UNIT_COST } from '../game/price'
import type { WeekResult } from '../game/settlement'
import { Amount, formatNumber } from './Amount'
import { Assets } from './Assets'
import { Thought } from './Thought'

interface Row {
  label: string
  detail?: string
  value: number
}

function StatementRows({ rows, className = '' }: { rows: Row[]; className?: string }) {
  return (
    <dl className={`statement-rows ${className}`.trim()}>
      {rows.map((row) => (
        <div className="statement-row" key={row.label}>
          <dt>{row.label}</dt>
          <dd className="statement-detail">{row.detail}</dd>
          <dd className="statement-value">
            <Amount value={row.value} unit="원" />
          </dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * ⑦ 1주차 결산(계획서 1.2). 정적 스타일 프레임으로 장부 디자인만 확인한다.
 * 손익과 현금을 나란히 두어 둘이 다르다는 것을 숫자로 보인다(계획서 3.4).
 * 비용은 '매출에서 뺄 비용' 아래에 들여써 양수로 적는다. 인주는 실제로 음수인 금액(손실)에만 쓴다(계획서 5.2).
 */
export function SettlementPage({ result, inventory, cash }: { result: WeekResult; inventory: number; cash: number }) {
  const times = (unit: number) => `${result.sold}개 × ${formatNumber(unit)}원`
  return (
    <div className="settlement">
      <header className="page-head">
        <p className="label">{copy.week}</p>
        <p className="goal">{copy.summary(formatNumber(result.price), result.sold)}</p>
      </header>

      <section className="statement">
        <h2 className="statement-title">{copy.profitTitle}</h2>
        <StatementRows rows={[{ label: copy.revenue, detail: times(result.price), value: result.revenue }]} />
        <p className="statement-group">{copy.costsGroup}</p>
        <StatementRows
          className="statement-costs"
          rows={[
            { label: copy.costs.costOfSold, detail: times(UNIT_COST), value: result.costOfSold },
            { label: copy.costs.shipping, detail: times(SHIPPING_PER_UNIT), value: result.shipping },
            { label: copy.costs.fixedCost, value: result.fixedCost },
          ]}
        />
        <p className="statement-total">
          <span className="statement-total-label">{copy.profit}</span>
          <Amount value={result.profit} unit="원" />
        </p>
      </section>

      <section className="statement">
        <h2 className="statement-title">{copy.cashTitle}</h2>
        <StatementRows
          rows={[
            { label: copy.cashIn, detail: copy.cashInDetail, value: result.cashIn },
            { label: copy.cashOut, detail: copy.cashOutDetail, value: result.cashOut },
          ]}
        />
        <p className="statement-subtotal">
          <span className="statement-total-label">{copy.cashChange}</span>
          <Amount value={result.cashChange} unit="원" />
        </p>
      </section>

      <Thought text={copy.thought(result.sold, inventory)} />
      <Assets inventory cash inventoryCount={inventory} cashAmount={cash} />
    </div>
  )
}
