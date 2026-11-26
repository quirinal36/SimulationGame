// 소리의 크기를 잰다(계획서 5.6, M4). 실행: npm run levels
// 재생에 쓰는 그래프(src/presentation/audio.ts)를 그대로 OfflineAudioContext로 렌더링해서
// 실내음의 평균·최대 음량, 노트북 스피커가 내는 대역(200Hz 이상)의 음량, 반복 이음매, 클릭의 크기와 길이를 본다.
// 귀로 듣는 확인(노트북 스피커에서 거슬리지 않는가)은 사람이 한다.
import { chromium } from 'playwright'
import { createServer } from 'vite'

const PORT = 5195
const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })

try {
  const page = await browser.newPage()
  await page.goto(`http://localhost:${PORT}/?frame=01-start`)
  const result = await page.evaluate(async () => {
    const audio = await import('/src/presentation/audio.ts')
    const RATE = 48_000
    const db = (x) => 20 * Math.log10(x)
    const rms = (data, from, to) => {
      let sum = 0
      for (let i = from; i < to; i++) sum += data[i] * data[i]
      return Math.sqrt(sum / (to - from))
    }
    const peak = (data, from = 0, to = data.length) => {
      let max = 0
      for (let i = from; i < to; i++) max = Math.max(max, Math.abs(data[i]))
      return max
    }
    const maxStep = (data, from, to) => {
      let max = 0
      for (let i = Math.max(1, from); i < to; i++) max = Math.max(max, Math.abs(data[i] - data[i - 1]))
      return max
    }

    // 실내음: 12초. 1.5초 페이드 인 뒤 2~12초를 잰다. 이음매는 6초에 있다
    const renderTone = async (highpass) => {
      const ctx = new OfflineAudioContext(1, RATE * 12, RATE)
      let destination = ctx.destination
      if (highpass) {
        const filter = ctx.createBiquadFilter()
        filter.type = 'highpass'
        filter.frequency.value = highpass
        filter.connect(ctx.destination)
        destination = filter
      }
      audio.buildRoomTone(ctx, 0, destination)
      return (await ctx.startRendering()).getChannelData(0)
    }
    const tone = await renderTone(0)
    const laptop = await renderTone(200)
    const from = RATE * 2
    const seam = RATE * 6
    const window = RATE * 0.005
    const seamStep = maxStep(tone, seam - window, seam + window)
    const otherStep = Math.max(maxStep(tone, from, seam - window), maxStep(tone, seam + window, tone.length))

    // 클릭
    const clickCtx = new OfflineAudioContext(1, RATE * 0.3, RATE)
    audio.scheduleClick(clickCtx, 0.01)
    const click = (await clickCtx.startRendering()).getChannelData(0)
    const clickPeak = peak(click)
    let first = -1
    let last = -1
    for (let i = 0; i < click.length; i++) {
      if (Math.abs(click[i]) > clickPeak / 100) {
        if (first < 0) first = i
        last = i
      }
    }

    return {
      toneRms: db(rms(tone, from, tone.length)),
      tonePeak: db(peak(tone, from)),
      laptopRms: db(rms(laptop, from, laptop.length)),
      seamStep,
      otherStep,
      clickPeak: db(clickPeak),
      clickMs: ((last - first) / RATE) * 1000,
    }
  })

  const f = (x) => x.toFixed(1)
  console.log(`실내음 평균(RMS)        ${f(result.toneRms)} dBFS`)
  console.log(`실내음 최대(peak)       ${f(result.tonePeak)} dBFS`)
  console.log(`  200Hz 이상만(노트북)  ${f(result.laptopRms)} dBFS`)
  console.log(
    `반복 이음매(6초)의 샘플 간 최대 변화 ${result.seamStep.toExponential(2)} — 다른 구간의 최대 ${result.otherStep.toExponential(2)}`,
  )
  console.log(`확정 클릭 최대         ${f(result.clickPeak)} dBFS, 길이 ${result.clickMs.toFixed(0)}ms(최대의 −40dB까지)`)
  if (result.seamStep > result.otherStep) {
    console.log('FAIL  이음매가 다른 구간보다 크게 튄다')
    process.exitCode = 1
  }
} finally {
  await browser.close()
  await server.close()
}
