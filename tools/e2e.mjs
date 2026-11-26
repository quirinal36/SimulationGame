// 브라우저 테스트(계획서 8.8, 10장). 실행: npm run test:e2e  (설치된 Google Chrome을 쓴다)
// 30초 시간 측정만 실제 속도로 돌리고, 나머지는 개발용 ?speed= 로 빨리 돌린다.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const PORT = 5197
const THOUGHTS = [
  '오늘부터 여기가 내 가게다.',
  '트레이 80개에 현금 240만 원.',
  '첫 주문이 들어오면 여기서 포장하겠지.',
  '얼마에 내놓을까?',
]

const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = `http://localhost:${PORT}`
const browser = await chromium.launch({ channel: 'chrome' })
const consoleErrors = []
let failures = 0

/**
 * 모든 페이지에:
 * - 만들어진 소리 장치를 window.__audio에 남긴다.
 * - 영상 요청의 캐시 방식을 window.__videoFetches에 남긴다(Playwright의 route는 HTTP 캐시를 끄므로
 *   캐시를 거치지 않고 다시 받는지는 요청에 실린 값으로 확인한다).
 * - window.__setHidden(true|false)으로 다른 탭으로 간 것처럼 만든다.
 * - window.__decisionWithin(ms): 결정 화면이 나타난 시각을 기다린다. 시간 안에 없으면 실패한다.
 */
function instrument() {
  const Native = window.AudioContext
  window.AudioContext = class extends Native {
    constructor(...args) {
      super(...args)
      window.__audio = this
    }
  }
  window.__videoFetches = []
  const nativeFetch = window.fetch
  window.fetch = (input, init) => {
    if (String(input).includes('sohee-intro.mp4')) window.__videoFetches.push(init?.cache ?? 'default')
    return nativeFetch(input, init)
  }
  let hidden = false
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  window.__setHidden = (value) => {
    hidden = value
    document.dispatchEvent(new Event('visibilitychange'))
  }
  window.__decisionWithin = (ms) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        observer.disconnect()
        reject(new Error(`${ms}ms 안에 결정 화면이 나타나지 않았다`))
      }, ms)
      const observer = new MutationObserver(() => {
        if (!document.querySelector('.decision')) return
        observer.disconnect()
        clearTimeout(timer)
        resolve(performance.now())
      })
      observer.observe(document.body, { childList: true, subtree: true })
    })
}

/** 클릭부터 결정 화면이 나타나기까지를 재는 장치. 클릭 전에 설치한다 */
function installHandoffTimer() {
  window.__t0 = 0
  document.addEventListener('click', () => (window.__t0 ||= performance.now()), { capture: true })
  window.__handoff = window.__decisionWithin(45_000)
}

/**
 * 페이지 안에서 실행: 글 덩어리가 무대 밖으로 나가거나, 장부면의 글 폭을 넘거나, 서로 겹치거나,
 * 제 상자 안에 다 들어가지 않는 곳을 찾는다.
 */
function checkLayout() {
  const problems = []
  const tolerance = 0.5
  const name = (el) => `.${[...el.classList].join('.')}`
  const stage = document.querySelector('.stage').getBoundingClientRect()
  const blocks = [
    '.start-block', '.wall-text', '.skip', '.page-week', '.page-foot .thought', '.assets', '.page-head',
    '.product', '.decision > .thought', '.price-table', '.decision > .button', '.confirmed', '.end',
    '.text-path .label', '.text-path-body', '.error-text', '.error-actions', '.statement', '.settlement > .thought',
  ]
  const elements = blocks.flatMap((selector) => [...document.querySelectorAll(selector)])
  for (const el of elements) {
    const box = el.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) continue
    const outside =
      box.left < stage.left - tolerance || box.right > stage.right + tolerance ||
      box.top < stage.top - tolerance || box.bottom > stage.bottom + tolerance
    if (outside) problems.push(`${name(el)}이(가) 무대 밖으로 나간다`)
    const page = el.closest('.right-page')
    if (page) {
      const style = getComputedStyle(page)
      const pageBox = page.getBoundingClientRect()
      const left = pageBox.left + parseFloat(style.paddingLeft)
      const right = pageBox.right - parseFloat(style.paddingRight)
      if (box.left < left - tolerance || box.right > right + tolerance) problems.push(`${name(el)}이(가) 장부면의 글 폭을 넘는다`)
    }
  }
  // 글끼리 겹치지 않는다. 상자가 아니라 글이 실제로 차지한 자리로 잰다(블록은 글보다 넓다)
  const ink = (el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return range.getBoundingClientRect()
  }
  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      const a = elements[i]
      const b = elements[j]
      if (a.contains(b) || b.contains(a)) continue
      const p = ink(a)
      const q = ink(b)
      if (!p.width || !p.height || !q.width || !q.height) continue
      const overlap =
        Math.min(p.right, q.right) - Math.max(p.left, q.left) > tolerance &&
        Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > tolerance
      if (overlap) problems.push(`${name(a)}와 ${name(b)}가 겹친다`)
    }
  }
  // 줄 안의 글이 제 상자를 넘지 않는다(잘리거나 옆 칸을 침범)
  const rows = '.asset-row, .cost-row, .price-row, .price-head, .confirmed-line, .name-tag, .notes li, .statement-row, .statement-total, .statement-subtotal'
  for (const el of document.querySelectorAll(rows)) {
    if (el.scrollWidth > el.clientWidth + 1) problems.push(`${name(el)}의 글이 상자보다 넓다`)
  }
  // 표의 칸마다: 글이 제 칸 안에 있고, 옆 칸의 글과 겹치지 않는다(빈 칸은 건너뛴다)
  for (const row of document.querySelectorAll('.price-row, .price-head, .statement-row')) {
    const cells = [...row.children].filter((cell) => cell.tagName !== 'INPUT' && cell.textContent.trim())
    const inks = cells.map(ink)
    cells.forEach((cell, i) => {
      const box = cell.getBoundingClientRect()
      if (inks[i].left < box.left - tolerance || inks[i].right > box.right + tolerance) {
        problems.push(`${name(row)}의 ${i + 1}번째 칸 글이 칸을 넘는다`)
      }
      if (i > 0 && inks[i - 1].right > inks[i].left - tolerance) problems.push(`${name(row)}의 ${i}·${i + 1}번째 칸 글이 겹친다`)
    })
  }
  // 스프레드에서 건너뛰기는 장부면 머리의 주차와 같은 기준선에 놓인다
  const skip = document.querySelector('.skip')
  const week = document.querySelector('.page-week[data-shown="true"]')
  if (skip && week) {
    const a = ink(skip)
    const b = ink(week)
    if (Math.abs(a.bottom - b.bottom) > 1) problems.push(`건너뛰기와 주차의 기준선이 ${(a.bottom - b.bottom).toFixed(1)}px 어긋난다`)
  }
  return problems
}

/** 영상 요소의 재생·정지·탐색을 클릭 기준 시각(ms)과 함께 기록한다 */
function recordMedia() {
  window.__media = []
  for (const type of ['play', 'pause', 'seeked']) {
    document.addEventListener(
      type,
      (event) => window.__media.push([type, performance.now() - window.__t0, event.target.currentTime]),
      true,
    )
  }
}

// E2E_ONLY=문구 로 이름에 그 문구가 든 시나리오만 돌린다
const only = process.env.E2E_ONLY

async function scenario(name, fn, { viewport = { width: 1280, height: 720 } } = {}) {
  if (only && !name.includes(only)) return
  const context = await browser.newContext({ viewport })
  await context.addInitScript(instrument)
  const page = await context.newPage()
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(`${name}: ${message.text()}`)
  })
  page.on('pageerror', (error) => consoleErrors.push(`${name}: ${error.message}`))
  const started = Date.now()
  try {
    const note = await fn(page)
    console.log(`ok    ${name}${note ? `  (${note})` : ''}  ${((Date.now() - started) / 1000).toFixed(1)}s`)
  } catch (error) {
    failures++
    console.log(`FAIL  ${name}\n      ${String(error.message).split('\n')[0]}`)
  } finally {
    await context.close()
  }
}

const startButton = (page) => page.getByRole('button', { name: '시작하기' })

/** 끝까지 보든 건너뛰든 글로 진행하든 같은 처음 상태여야 한다(10장) */
async function expectFreshDecision(page) {
  await page.locator('.decision').waitFor({ timeout: 5_000 })
  assert.equal(await page.locator('.price-row input:checked').count(), 0, '가격이 미선택이 아니다')
  assert.ok(await page.getByRole('button', { name: '판매가 확정' }).isDisabled(), '확정 버튼이 꺼져 있지 않다')
  const assets = await page.locator('.assets').innerText()
  assert.ok(assets.includes('80') && assets.includes('2,400,000'), `자산이 다르다: ${assets}`)
}

try {
  await scenario('정상 재생: 30.0초 ± 0.25초에 판매가 선택지가 켜진다', async (page) => {
    await page.goto(base)
    await startButton(page).waitFor()
    await page.evaluate(installHandoffTimer)
    await startButton(page).click()

    // 영상이 실제로 재생되는지: 10초 시점에 영상 시간이 5초 안팎
    await page.waitForTimeout(10_000)
    const videoTime = await page.evaluate(() => document.querySelector('video')?.currentTime ?? -1)
    assert.ok(videoTime > 4.5 && videoTime < 7, `10초 시점의 영상 시간 ${videoTime}`)

    const seconds = await page.evaluate(async () => ((await window.__handoff) - window.__t0) / 1000)
    assert.ok(Math.abs(seconds - 30) <= 0.25, `${seconds.toFixed(3)}초`)
    await expectFreshDecision(page)
    return `${seconds.toFixed(3)}초`
  })

  await scenario('생각 네 문장이 차례로 나오고, 라이브 영역 하나가 같은 문장을 읽는다(8배속)', async (page) => {
    await page.goto(`${base}/?speed=8`)
    await startButton(page).click()
    const live = page.locator('[aria-live="polite"]')
    for (const text of THOUGHTS) {
      await page.locator('p.thought', { hasText: text }).waitFor({ timeout: 6_000 })
      assert.equal(await live.count(), 1, '라이브 영역이 하나가 아니다')
      assert.equal(await live.textContent(), text, '라이브 영역이 보이는 문장과 다르다')
    }
    await expectFreshDecision(page)
  })

  await scenario('다른 탭으로 가면 영상과 시계가 멈춘다', async (page) => {
    await page.goto(base)
    await startButton(page).click()
    await page.waitForTimeout(6_000)
    const setHidden = (hidden) => page.evaluate((h) => window.__setHidden(h), hidden)
    await setHidden(true)
    await page.waitForTimeout(300)
    const a = await page.evaluate(() => document.querySelector('video').currentTime)
    await page.waitForTimeout(1_500)
    const b = await page.evaluate(() => document.querySelector('video').currentTime)
    assert.ok(Math.abs(b - a) < 0.05, `숨긴 동안 영상이 ${(b - a).toFixed(2)}초 흘렀다`)
    await setHidden(false)
    await page.waitForTimeout(1_000)
    const c = await page.evaluate(() => document.querySelector('video').currentTime)
    assert.ok(c - b > 0.5, '돌아와도 영상이 다시 흐르지 않는다')
  })

  await scenario('마지막 프레임 뒤에 탭을 숨겼다 돌아와도 처음으로 되감기지 않는다(8배속)', async (page) => {
    await page.goto(`${base}/?speed=8`)
    await startButton(page).click()
    // 영상이 끝나기 직전에 숨긴다
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) >= 24, null, {
      polling: 'raf',
      timeout: 10_000,
    })
    await page.evaluate(() => window.__setHidden(true))
    // 숨긴 사이에 영상이 끝까지 간 순간을 만든다: 마지막 프레임 뒤, 결정 화면으로 넘어가기 전
    await page.evaluate(async () => {
      const video = document.querySelector('video')
      const seeked = new Promise((resolve) => video.addEventListener('seeked', resolve, { once: true }))
      video.currentTime = video.duration
      await seeked
      window.__plays = 0
      document.addEventListener('play', () => window.__plays++, true)
      // 9.6초 이전의 풀블리드 글이 다시 나오면 도입부가 되감긴 것이다
      window.__rewound = false
      new MutationObserver(() => {
        if (document.querySelector('.wall-text')) window.__rewound = true
      }).observe(document.body, { childList: true, subtree: true })
    })
    assert.ok(await page.evaluate(() => document.querySelector('video').ended), '영상이 끝난 상태를 만들지 못했다')
    await page.waitForTimeout(800)
    assert.equal(await page.locator('.decision').count(), 0, '숨긴 동안 결정 화면으로 넘어갔다')
    // 돌아온 첫 프레임에 넘어가야 한다. 끝난 영상의 시간을 버리면 남은 2초(8배속에서 250ms)를 더 머문다
    const lag = await page.evaluate(async () => {
      const decision = window.__decisionWithin(3_000)
      const shown = performance.now()
      window.__setHidden(false)
      return (await decision) - shown
    })
    assert.ok(lag < 150, `돌아온 뒤 ${lag.toFixed(0)}ms 뒤에야 넘어갔다`)
    assert.equal(await page.evaluate(() => window.__plays), 0, '끝난 영상을 다시 재생했다')
    assert.equal(await page.evaluate(() => window.__rewound), false, '도입부가 처음으로 되감겼다')
    await expectFreshDecision(page)
    // 결정 화면에서도 다른 탭으로 가면 실내음이 멈추고, 돌아오면 이어진다
    await page.evaluate(() => window.__setHidden(true))
    await page.waitForFunction(() => window.__audio?.state === 'suspended', null, { timeout: 2_000 })
    await page.evaluate(() => window.__setHidden(false))
    await page.waitForFunction(() => window.__audio?.state === 'running', null, { timeout: 2_000 })
  })

  await scenario('완주 → 확정 → 다시 보기 → 두 번째 완주도 30초이고 예열한다', async (page) => {
    // 첫 회차는 8배속으로 끝까지 본다
    await page.goto(`${base}/?speed=8`)
    await startButton(page).click()
    await page.locator('.decision').waitFor({ timeout: 10_000 })
    await page.locator('.price-row').nth(1).click()
    await page.getByRole('button', { name: '29,000원으로 확정' }).click()
    await page.getByRole('button', { name: '처음부터 다시 보기' }).click()
    await startButton(page).waitFor()
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), '시작하기', '초점이 시작하기로 가지 않았다')

    // 두 번째 회차는 실제 속도로 잰다(배속은 회차마다 주소에서 다시 읽는다)
    await page.evaluate(() => history.replaceState(null, '', '/'))
    await page.evaluate(installHandoffTimer)
    await page.evaluate(recordMedia)
    await page.evaluate(() => {
      window.__focused = []
      document.addEventListener(
        'focusin',
        (event) => window.__focused.push([event.target.className, performance.now() - window.__t0]),
        true,
      )
    })
    await startButton(page).click()
    assert.equal(await page.locator('.decision').count(), 0, '이전 회차의 결정 화면이 먼저 그려졌다')
    assert.equal(await page.locator('.warehouse').count(), 1, '첫 장면이 창고 전경이 아니다')
    // 새 영상이 실제로 흐른다
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 1.5, null, { timeout: 8_000 })

    const seconds = await page.evaluate(async () => ((await window.__handoff) - window.__t0) / 1000)
    assert.ok(Math.abs(seconds - 30) <= 0.25, `두 번째 회차 ${seconds.toFixed(3)}초`)
    const early = (await page.evaluate(() => window.__focused)).filter(([name, ms]) => name === 'product-name' && ms < 29_000)
    assert.equal(early.length, 0, `30초 전에 결정 제목으로 초점이 갔다: ${early.map(([, ms]) => ms.toFixed(0)).join(', ')}ms`)
    // 예열: 1.5초 안에 재생 → 정지 → 0초로 되감기, 그리고 4초에 본재생
    const media = await page.evaluate(() => window.__media)
    const describe = media.map(([type, ms, at]) => `${type}@${ms.toFixed(0)}ms(${at.toFixed(2)})`).join(', ')
    const warmPlay = media.findIndex(([type, ms]) => type === 'play' && ms < 1_500)
    const warmPause = media.findIndex(([type, ms], i) => type === 'pause' && ms < 1_500 && i > warmPlay)
    const rewound = media.findIndex(([type, ms, at], i) => type === 'seeked' && ms < 1_500 && at === 0 && i > warmPause)
    const main = media.findIndex(([type, ms], i) => type === 'play' && ms > 3_500 && ms < 4_600 && i > rewound)
    assert.ok(warmPlay >= 0 && warmPause > 0 && rewound > 0 && main > 0, `예열 순서가 다르다: ${describe}`)
    await expectFreshDecision(page)
    return `${seconds.toFixed(3)}초`
  })

  await scenario('내려받은 영상이 재생되지 않으면 다시 받아 새 회차를 시작한다(8배속)', async (page) => {
    // 다시 시도 전까지의 응답은 HTTP 200이지만 영상이 아니다. 내려받기는 성공하고 재생에서 실패한다.
    // (개발 서버의 StrictMode는 처음에 요청을 한 번 더 보냈다가 끊으므로 첫 요청 하나만 망가뜨리면 안 된다)
    let corrupt = true
    let requestsAfterRetry = 0
    await page.route('**/media/sohee-intro.mp4', async (route) => {
      if (corrupt) return route.fulfill({ status: 200, contentType: 'video/mp4', body: 'not a video' })
      requestsAfterRetry++
      return route.continue()
    })
    await page.goto(`${base}/?speed=8`)
    await startButton(page).click()
    await page.getByRole('alert').filter({ hasText: '영상을 재생하지 못했습니다.' }).waitFor({ timeout: 10_000 })
    // 초점이 다시 시도에 있어 키보드로 바로 누를 수 있다
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), '다시 시도')
    corrupt = false
    const fetchesBefore = await page.evaluate(() => window.__videoFetches.length)
    await page.keyboard.press('Enter')
    // 새로 받은 영상이 실제로 흐른 뒤에 결정 화면으로 간다
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 1, null, { timeout: 15_000 })
    await page.locator('.decision').waitFor({ timeout: 15_000 })
    assert.equal(requestsAfterRetry, 1, `다시 시도 뒤 영상 요청 ${requestsAfterRetry}회`)
    const retryFetch = await page.evaluate((n) => window.__videoFetches.slice(n), fetchesBefore)
    assert.deepEqual(retryFetch, ['reload'], `다시 받을 때 캐시를 거쳤다: ${retryFetch.join(', ')}`)
    await expectFreshDecision(page)
  })

  await scenario('재생 실패 → 글로 진행 → 확정 → 다시 보기: 실패한 영상을 버리고 새로 받는다(8배속)', async (page) => {
    let corrupt = true
    let requestsAfterRestart = 0
    await page.route('**/media/sohee-intro.mp4', async (route) => {
      if (corrupt) return route.fulfill({ status: 200, contentType: 'video/mp4', body: 'not a video' })
      requestsAfterRestart++
      return route.continue()
    })
    await page.goto(`${base}/?speed=8`)
    await startButton(page).click()
    await page.getByRole('alert').filter({ hasText: '영상을 재생하지 못했습니다.' }).waitFor({ timeout: 10_000 })
    await page.getByRole('button', { name: '글로 진행' }).click()
    await page.getByRole('button', { name: '판매가 정하기' }).click()
    await page.locator('.price-row').nth(1).click()
    await page.getByRole('button', { name: '29,000원으로 확정' }).click()
    corrupt = false
    const fetchesBefore = await page.evaluate(() => window.__videoFetches.length)
    await page.getByRole('button', { name: '처음부터 다시 보기' }).click()
    await startButton(page).waitFor({ timeout: 15_000 })
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), '시작하기', '초점이 시작하기로 가지 않았다')
    assert.equal(requestsAfterRestart, 1, `다시 보기 뒤 영상 요청 ${requestsAfterRestart}회`)
    const restartFetch = await page.evaluate((n) => window.__videoFetches.slice(n), fetchesBefore)
    assert.deepEqual(restartFetch, ['reload'], `다시 받을 때 캐시를 거쳤다: ${restartFetch.join(', ')}`)
    await startButton(page).click()
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 1, null, { timeout: 10_000 })
    await expectFreshDecision(page)
  })

  await scenario('시작하자마자 탭을 숨기면 소리 장치와 예열을 돌아올 때까지 미룬다', async (page) => {
    await page.goto(base)
    await startButton(page).waitFor()
    await page.evaluate(() => {
      window.__t0 = performance.now()
      // 실제 클릭(사용자 활성화)은 그대로 두고, 클릭이 처리되기 직전에 탭을 숨긴다
      document.addEventListener('click', () => window.__setHidden(true), { capture: true, once: true })
    })
    await page.evaluate(recordMedia)
    await startButton(page).click()
    await page.waitForTimeout(600)
    assert.equal(await page.evaluate(() => window.__audio === undefined), true, '숨은 탭에서 소리 장치를 열었다')
    assert.equal(await page.evaluate(() => window.__media.length), 0, '숨은 탭에서 영상을 예열했다')
    await page.evaluate(() => window.__setHidden(false))
    await page.waitForFunction(() => window.__audio?.state === 'running', null, { timeout: 3_000 })
    await page.waitForFunction(() => window.__media.some(([type]) => type === 'play'), null, { timeout: 3_000 })
  })

  // 10장: 1920×1080과 1280×720에서 생각, 자산, 가격표가 겹치거나 잘리지 않는다.
  // 재생과 같은 컴포넌트를 고정 상태로 그린 스타일 프레임 전부를 두 해상도에서 잰다(전환 중인 프레임은 뺀다)
  const { frames } = await server.ssrLoadModule('/src/dev/frames.ts')
  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1280, height: 720 },
  ]) {
    await scenario(
      `${viewport.width}×${viewport.height}: 모든 프레임에서 글이 겹치거나 잘리지 않는다`,
      async (page) => {
        const problems = []
        for (const frame of frames.filter((f) => f.id !== '04-transition')) {
          await page.goto(`${base}/?frame=${frame.id}`)
          await page.waitForFunction(() => window.__frameReady === true, null, { timeout: 15_000 })
          const found = await page.evaluate(checkLayout)
          problems.push(...found.map((p) => `${frame.id}: ${p}`))
        }
        assert.equal(problems.length, 0, problems.slice(0, 3).join(' / '))
        return `${frames.length - 1}개 프레임`
      },
      { viewport },
    )
  }

  await scenario('불러오기를 다시 시도해도 실패하면 초점이 다시 시도에 남는다', async (page) => {
    await page.route('**/media/sohee-intro.mp4', (route) => route.abort())
    await page.goto(base)
    const retry = page.getByRole('button', { name: '다시 시도' })
    await retry.waitFor()
    await retry.focus()
    await page.keyboard.press('Enter')
    await page.getByRole('alert').filter({ hasText: '영상을 불러오지 못했습니다.' }).waitFor()
    await page.waitForFunction(() => document.activeElement?.textContent === '다시 시도', null, { timeout: 5_000 })
  })

  await scenario('건너뛰기 → 같은 처음 상태', async (page) => {
    await page.goto(base)
    await startButton(page).click()
    await page.waitForTimeout(1_500)
    await page.getByRole('button', { name: '건너뛰기' }).click()
    await expectFreshDecision(page)
  })

  await scenario('키보드만으로 시작, 건너뛰기, 선택, 확정', async (page) => {
    await page.goto(base)
    await startButton(page).waitFor()
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), '시작하기')
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: '건너뛰기' }).waitFor()
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), '건너뛰기')
    await page.keyboard.press('Enter')
    await page.locator('.decision').waitFor()
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'product-name', '초점이 제목으로 가지 않았다')
    await page.keyboard.press('Tab') // 첫 가격
    await page.keyboard.press('ArrowDown') // 29,000원
    await page.keyboard.press('Tab') // 확정 버튼
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), '29,000원으로 확정')
    await page.keyboard.press('Enter')
    await page.getByText('이번 주는 29,000원. 주문을 보고 다음 주 가격을 정하자.').waitFor()
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'confirmed-line')
  })

  await scenario('확정은 가격만 기록하고 현금과 재고는 그대로', async (page) => {
    await page.goto(base)
    await startButton(page).click()
    await page.getByRole('button', { name: '건너뛰기' }).click()
    await page.locator('.price-row').nth(2).click()
    await page.getByRole('button', { name: '34,000원으로 확정' }).click()
    await page.getByText('이번 주는 34,000원. 주문을 보고 다음 주 가격을 정하자.').waitFor()
    const assets = await page.locator('.assets').innerText()
    assert.ok(assets.includes('80') && assets.includes('2,400,000'), `자산이 바뀌었다: ${assets}`)
  })

  await scenario('확정 뒤 처음부터 다시 보기', async (page) => {
    await page.goto(base)
    await startButton(page).click()
    await page.getByRole('button', { name: '건너뛰기' }).click()
    await page.locator('.price-row').nth(1).click()
    await page.getByRole('button', { name: '29,000원으로 확정' }).click()
    await page.getByRole('button', { name: '처음부터 다시 보기' }).click()
    await startButton(page).waitFor()
    await startButton(page).click()
    await page.getByRole('button', { name: '건너뛰기' }).click()
    await expectFreshDecision(page)
  })

  await scenario('영상을 불러오지 못하면 글로 진행', async (page) => {
    await page.route('**/media/sohee-intro.mp4', (route) => route.abort())
    await page.goto(base)
    await page.getByRole('button', { name: '글로 진행' }).click()
    for (const text of THOUGHTS) await page.getByText(text, { exact: true }).waitFor()
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), '첫 번째 주', '초점이 글의 제목으로 가지 않았다')
    await page.getByRole('button', { name: '판매가 정하기' }).click()
    await expectFreshDecision(page)
    // 이 길에서도 확정 클릭음을 낼 소리 장치가 열려 있다
    await page.locator('.price-row').nth(0).click()
    await page.getByRole('button', { name: '24,000원으로 확정' }).click()
    await page.getByText('이번 주는 24,000원. 주문을 보고 다음 주 가격을 정하자.').waitFor()
    assert.ok(await page.evaluate(() => window.__audio?.state === 'running'), '소리 장치가 열리지 않았다')
  })
} finally {
  await browser.close()
  await server.close()
}

// 영상 요청을 일부러 끊은 시나리오의 네트워크 오류는 정상이다
const expectedNetworkErrors = ['영상을 불러오지 못하면', '불러오기를 다시 시도해도']
const unexpected = consoleErrors.filter((line) => !expectedNetworkErrors.some((name) => line.startsWith(name)))
if (unexpected.length) {
  failures++
  console.log('FAIL  콘솔 오류 없음')
  for (const line of unexpected) console.log(`      ${line}`)
} else {
  console.log('ok    콘솔 오류 없음')
}

if (failures) process.exitCode = 1
