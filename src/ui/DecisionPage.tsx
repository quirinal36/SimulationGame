import { useEffect, useId, useRef, useState } from 'react'
import { decisionCopy as copy } from '../content/decision.ko'
import { PRICE_OPTIONS, unitProfit, unitsToCoverFixedCost } from '../game/price'
import { Amount, formatNumber } from './Amount'
import { Assets } from './Assets'
import { Thought } from './Thought'

export interface DecisionProps {
  /** 스타일 프레임용 처음 선택 */
  selected?: number | null
  /** 게임 상태에 기록된 이번 주 판매가(game/state.ts). 있으면 확정 화면을 그린다 */
  confirmedPrice?: number | null
  /** 확정. 기록은 부른 쪽이 게임 상태에 한다 */
  onConfirm?: (price: number) => void
  onRestart?: () => void
  /** 재생 중에 이 화면으로 넘어오면 초점을 제목으로 옮긴다(계획서 8.6) */
  focusOnMount?: boolean
}

/**
 * 첫 결정: 판매가를 고르고 확정한다(계획서 4.3).
 * 고르는 동안의 선택은 이 화면의 상태이고, 확정해야 게임 상태에 기록된다. 현금과 재고는 바뀌지 않는다.
 */
export function DecisionPage({
  selected: initialSelected = null,
  confirmedPrice = null,
  onConfirm,
  onRestart,
  focusOnMount = false,
}: DecisionProps) {
  const [selected, setSelected] = useState<number | null>(initialSelected)
  const confirmed = confirmedPrice !== null
  const group = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const confirmedRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (focusOnMount) headingRef.current?.focus()
  }, [focusOnMount])

  useEffect(() => {
    if (confirmed && focusOnMount) confirmedRef.current?.focus()
  }, [confirmed, focusOnMount])

  const confirm = () => {
    if (selected !== null) onConfirm?.(selected)
  }

  return (
    <div className="decision">
      <header className="page-head">
        <p className="label">{copy.week}</p>
        <p className="goal">{copy.goal}</p>
      </header>

      {confirmed ? (
        <>
          <section className="confirmed">
            {/* 확정한 값이 이 화면에서 가장 무거워야 한다. 자산 숫자보다 앞서 읽히게 한 줄로 묶는다 */}
            <p className="confirmed-line" ref={confirmedRef} tabIndex={-1}>
              <span className="confirmed-label">{copy.confirmedLabel}</span>
              <Amount value={confirmedPrice} unit="원" />
              <span className="seal">{copy.mark}</span>
            </p>
            <Thought text={copy.confirmedThought(formatNumber(confirmedPrice))} />
          </section>
          <div className="end">
            <p className="end-note">{copy.end}</p>
            <button type="button" className="text-button" onClick={onRestart ?? (() => window.location.reload())}>
              {copy.restart}
            </button>
          </div>
        </>
      ) : (
        <>
          <section className="product">
            <h2 className="product-name" ref={headingRef} tabIndex={-1}>
              {copy.product}
            </h2>
            <dl className="cost-rows">
              {copy.costs.map((row) => (
                <div className="cost-row" key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>
                    <Amount value={row.value} unit="원" />
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <Thought text={copy.thought} />

          <fieldset className="price-table">
            <legend className="visually-hidden">{copy.head.price}</legend>
            <div className="price-head" aria-hidden="true">
              <span>{copy.head.price}</span>
              <span>
                {copy.head.profit}
                <sup className="note-mark">{copy.notes[0].mark}</sup>
              </span>
              <span>
                {copy.head.cover}
                <sup className="note-mark">{copy.notes[1].mark}</sup>
              </span>
            </div>
            {PRICE_OPTIONS.map((price) => (
              <label className="price-row" key={price} data-selected={selected === price}>
                <input
                  type="radio"
                  name={group}
                  value={price}
                  checked={selected === price}
                  onChange={() => setSelected(price)}
                  aria-label={`${formatNumber(price)}원, 개당 이익 ${formatNumber(unitProfit(price))}원, 고정비를 채우려면 ${unitsToCoverFixedCost(price)}개`}
                />
                <span className="price">
                  <span className="radio" aria-hidden="true" />
                  <Amount value={price} unit="원" />
                </span>
                <span className="profit">
                  <Amount value={unitProfit(price)} unit="원" />
                </span>
                <span className="cover">
                  <Amount value={unitsToCoverFixedCost(price)} unit="개" />
                </span>
              </label>
            ))}
            <ol className="notes">
              {copy.notes.map((note) => (
                <li key={note.mark}>
                  <span className="note-num">{note.mark}</span>
                  <span>{note.text}</span>
                </li>
              ))}
            </ol>
          </fieldset>

          <button type="button" className="button primary" disabled={selected === null} onClick={confirm}>
            {selected === null ? copy.confirmIdle : copy.confirmWith(formatNumber(selected))}
          </button>
        </>
      )}

      <Assets inventory cash />
    </div>
  )
}
