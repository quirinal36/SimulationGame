// 순수 함수의 단위 테스트(계획서 8.8). 실행: npm run test:unit
// 의존성을 더하지 않으려고 Vite의 ssrLoadModule로 TypeScript 모듈을 그대로 읽는다.
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
let failures = 0

async function test(name, fn) {
  try {
    await fn()
    console.log(`ok    ${name}`)
  } catch (error) {
    failures++
    console.log(`FAIL  ${name}\n      ${error.message}`)
  }
}

try {
  const price = await server.ssrLoadModule('/src/game/price.ts')
  const { stateAt } = await server.ssrLoadModule('/src/presentation/timeline.ts')
  const { intro } = await server.ssrLoadModule('/src/content/intro.cues.ts')
  const s = (t, options) => stateAt(t, options)

  await test('개당 이익은 6,000 / 11,000 / 16,000원', () => {
    assert.deepEqual(price.PRICE_OPTIONS.map(price.unitProfit), [6_000, 11_000, 16_000])
  })

  await test('고정비를 채우는 판매량은 17 / 10 / 7개', () => {
    assert.deepEqual(price.PRICE_OPTIONS.map(price.unitsToCoverFixedCost), [17, 10, 7])
  })

  await test('0~4초는 창고 전경, 4초부터 소희', () => {
    assert.equal(s(0).shot, 'warehouse')
    assert.equal(s(3.99).shot, 'warehouse')
    assert.equal(s(4).shot, 'sohee')
  })

  await test('이름표는 4.0~9.6초에만', () => {
    assert.equal(s(3.9).nameTag, false)
    assert.equal(s(6).nameTag, true)
    assert.equal(s(9.6).nameTag, false)
  })

  await test('생각은 4.1의 구간에만 나온다', () => {
    assert.equal(s(6).thought, '오늘부터 여기가 내 가게다.')
    assert.equal(s(9).thought, null)
    assert.equal(s(13).thought, '트레이 80개에 현금 240만 원.')
    assert.equal(s(17).thought, null)
    assert.equal(s(20).thought, '첫 주문이 들어오면 여기서 포장하겠지.')
    assert.equal(s(24.5).thought, null)
    assert.equal(s(27).thought, '얼마에 내놓을까?')
  })

  await test('각 생각은 최소 노출 시간 이상 머문다(4.2)', () => {
    const minimum = [3.7, 4.3, 4.7, 3.0]
    intro.thoughts.forEach((line, i) => {
      assert.ok(line.to - line.from >= minimum[i], `${line.text}: ${line.to - line.from}초 < ${minimum[i]}초`)
    })
  })

  await test('스프레드는 9.6초에 시작해 10.5초에 끝난다', () => {
    assert.equal(s(9.6).spread, 0)
    assert.ok(s(10).spread > 0 && s(10).spread < 1)
    assert.equal(s(10.5).spread, 1)
  })

  await test('모션 줄이기에서는 스프레드가 즉시 바뀐다', () => {
    assert.equal(s(9.59, { reducedMotion: true }).spread, 0)
    assert.equal(s(9.6, { reducedMotion: true }).spread, 1)
  })

  await test('재고는 11.3초, 현금은 11.9초에 나타난다', () => {
    assert.equal(s(11.29).inventory, false)
    assert.equal(s(11.3).inventory, true)
    assert.equal(s(11.89).cash, false)
    assert.equal(s(11.9).cash, true)
  })

  await test('영상 시간 = 도입부 시간 − 4초', () => {
    assert.equal(s(13).videoTime, 9)
    assert.equal(s(2).videoTime, null)
  })

  await test('30초에 결정 화면으로 넘어간다', () => {
    assert.equal(s(29.99).shot, 'sohee')
    assert.equal(s(30).shot, 'decision')
  })

  // ── 시계(presentation/clock.ts) ──
  const { stepClock, shouldResumeVideo, initialClock } = await server.ssrLoadModule('/src/presentation/clock.ts')
  const video = (currentTime, ended = false) => ({ currentTime, ended })

  await test('시계: 4초 전에는 경과 시간, 4초에 영상을 한 번만 시작한다', () => {
    let step = stepClock(initialClock, 3.9, video(0))
    assert.equal(step.state.time, 3.9)
    assert.equal(step.startVideo, false)
    step = stepClock(step.state, 0.2, video(0))
    assert.equal(step.state.time, 4, '4초에 맞춰 시작하지 않았다')
    assert.equal(step.startVideo, true)
    step = stepClock(step.state, 0.016, video(0.01))
    assert.equal(step.startVideo, false, '영상을 두 번 시작했다')
  })

  await test('시계: 재생 중에는 영상 시간을 따르고, 영상이 멈추면 함께 멈춘다', () => {
    const playing = { time: 10, videoStarted: true, handedOff: false }
    assert.equal(stepClock(playing, 0.5, video(7)).state.time, 11)
    // 버퍼링으로 영상이 7초에 멈춰 있으면 경과 시간이 흘러도 화면은 그대로다
    assert.equal(stepClock({ ...playing, time: 11 }, 0.5, video(7)).state.time, 11)
  })

  await test('시계: 숨은 사이에 영상이 끝났다면 — 다시 재생하지 않고, 돌아온 첫 프레임에 한 번만 넘긴다', () => {
    // 마지막 프레임이 28초를 기록한 뒤 탭을 숨겼고, 그사이 영상이 26초 끝까지 갔다
    for (const time of [28, 29.96]) {
      const last = { time, videoStarted: true, handedOff: false }
      const ended = video(26, true)
      assert.equal(shouldResumeVideo(last, ended), false, '끝난 영상에 play()를 부른다')
      const step = stepClock(last, 0.016, ended)
      assert.equal(step.handoff, true, `${time}초에서: 끝난 영상의 시간을 버리고 ${step.state.time}초에 머문다`)
      assert.equal(step.state.time, 30)
      assert.equal(stepClock(step.state, 0.05, ended).handoff, false, '두 번 넘겼다')
      assert.equal(shouldResumeVideo(step.state, video(20)), false, '넘긴 뒤에 재생을 다시 시작한다')
    }
  })

  await test('시계: 영상이 26초보다 일찍 끝나면 남은 시간은 경과 시간으로 채운다', () => {
    const state = { time: 29.0, videoStarted: true, handedOff: false }
    const ended = video(25.5, true)
    let step = stepClock(state, 0.016, ended)
    assert.ok(Math.abs(step.state.time - 29.5) < 1e-9, `끝난 지점(29.5초)으로 가지 않았다: ${step.state.time}`)
    assert.equal(step.handoff, false)
    step = stepClock(step.state, 0.6, ended)
    assert.equal(step.handoff, true)
  })

  await test('시계: 재생 중에 탭을 숨겼다 돌아오면 영상을 이어 간다', () => {
    assert.equal(shouldResumeVideo({ time: 15, videoStarted: true, handedOff: false }, video(11)), true)
    assert.equal(shouldResumeVideo({ time: 2, videoStarted: false, handedOff: false }, video(0)), false)
  })

  // ── 게임 상태(game/state.ts) ──
  const game = await server.ssrLoadModule('/src/game/state.ts')

  await test('확정은 판매가만 기록하고 현금과 재고는 그대로 둔다', () => {
    assert.equal(game.initialGame.price, null)
    const next = game.confirmPrice(game.initialGame, 29_000)
    assert.deepEqual(next, { ...game.initialGame, price: 29_000 })
    assert.equal(game.initialGame.price, null, '처음 상태를 바꿨다')
    assert.throws(() => game.confirmPrice(game.initialGame, 30_000), RangeError)
  })

  // ── 결산(game/settlement.ts, ⑦ 정적 프레임) ──
  const { settleWeek, weeksOfStock } = await server.ssrLoadModule('/src/game/settlement.ts')
  const { settlementCopy } = await server.ssrLoadModule('/src/content/settlement.ko.ts')

  await test('결산: 29,000원에 24개면 주간 이익 164,000원(계획서 3.4의 예)', () => {
    const week = settleWeek(29_000, 24)
    assert.equal(week.revenue, 696_000)
    assert.equal(week.costOfSold, 360_000)
    assert.equal(week.shipping, 72_000)
    assert.equal(week.fixedCost, 100_000)
    assert.equal(week.profit, 164_000)
  })

  await test('결산: 현금은 이익과 다르다 — 팔린 상품의 원가는 이번 주 현금에서 빠지지 않는다', () => {
    const week = settleWeek(29_000, 24)
    assert.equal(week.cashIn, 696_000)
    assert.equal(week.cashOut, 172_000)
    assert.equal(week.cashChange, 524_000)
    assert.equal(week.cashChange - week.profit, week.costOfSold)
  })

  await test('결산: 소희의 생각 속 숫자가 장부와 맞는다', () => {
    const week = settleWeek(29_000, 24)
    const left = 80 - week.sold
    const text = settlementCopy.thought(week.sold, left)
    assert.ok(text.includes('24개') && text.includes('56개'), text)
    const weeks = weeksOfStock(left, week.sold)
    assert.ok(weeks > 2 && weeks < 3, `'두 주를 조금 넘기겠다'와 맞지 않는다: ${weeks.toFixed(2)}주`)
  })

  await test('금액: 음수는 진짜 빼기 부호로 적는다', async () => {
    const { formatNumber } = await server.ssrLoadModule('/src/ui/Amount.tsx')
    assert.equal(formatNumber(-36_000), '−36,000')
    assert.equal(formatNumber(2_924_000), '2,924,000')
  })
} finally {
  await server.close()
}

if (failures) process.exitCode = 1
