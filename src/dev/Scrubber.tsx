import { useState } from 'react'
import { stateAt } from '../presentation/timeline'
import { Scene } from '../stage/Scene'
import { Stage } from '../stage/Stage'

/** ?scrub — 개발 중에만. 시간 막대로 도입부의 아무 순간이나 멈춰 보고 큐를 다듬는다(계획서 8.7). */
export function Scrubber() {
  const [t, setT] = useState(6)
  return (
    <>
      <Stage>
        <Scene state={stateAt(t)} />
      </Stage>
      <div className="scrubber">
        <input
          type="range"
          min={0}
          max={30}
          step={0.05}
          value={t}
          onChange={(event) => setT(Number(event.target.value))}
          aria-label="도입부 시간"
        />
        <output>{t.toFixed(2)}초</output>
      </div>
    </>
  )
}
