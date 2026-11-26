// 사진과 영상 위 글자의 명도 대비(계획서 5.4, M4). 실행: npm run contrast  (ffmpeg 필요)
// 실제 화면에서 글이 차지한 자리를 재고, 그 뒤에 놓이는 영상의 모든 프레임(또는 사진)에서
// 먹청 글자와 배경의 대비를 구한다. 배경은 글 둘레 8px까지 넣고, 프레임마다 어두운 쪽 5% 지점을 쓴다.
// 기준: WCAG 4.5:1. 못 미치면 계획서대로 지면색의 얇은 띠로 바꾼다.
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const PORT = 5194
const VIDEO = 'public/media/sohee-intro.mp4'
const WAREHOUSE = 'public/media/warehouse-wide.webp'
const FPS = 24
const PAD = 8

const linear = (c) => {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const luminance = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
const INK = luminance(0x1b, 0x24, 0x33)
const contrast = (bg) => (bg + 0.05) / (INK + 0.05)

/** 실제 화면(1920×1080)에서 글이 차지한 자리 */
async function measureBoxes() {
  const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'error' })
  await server.listen()
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
    const boxes = {}
    // 풀블리드의 이름표와 첫 생각(6.0초), 첫 생각이 두 줄이 되는지도 함께 본다
    for (const [frame, selectors] of [
      ['03-sohee', { nameTag: '.wall-text .name-tag', thought: '.wall-text .thought', skip: '.skip' }],
    ]) {
      await page.goto(`http://localhost:${PORT}/?frame=${frame}`)
      await page.waitForFunction(() => window.__frameReady === true, null, { timeout: 15_000 })
      for (const [key, selector] of Object.entries(selectors)) {
        boxes[key] = await page.evaluate((s) => {
          const el = document.querySelector(s)
          const range = document.createRange()
          range.selectNodeContents(el)
          const r = range.getBoundingClientRect()
          // 글 뒤에 불투명한 바탕을 깔았다면 대비는 그 바탕과 잰다
          const match = getComputedStyle(el).backgroundColor.match(/rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/)
          const opaque = match && (match[4] === undefined || Number(match[4]) === 1)
          return { x: r.left, y: r.top, w: r.width, h: r.height, background: opaque ? match.slice(1, 4).map(Number) : null }
        }, selector)
      }
    }
    return boxes
  } finally {
    await browser.close()
    await server.close()
  }
}

/** 영상(또는 사진)의 한 영역을 RGB 프레임들로 읽는다 */
function readFrames(input, box, { from = 0, duration } = {}) {
  const x = Math.max(0, Math.floor(box.x) - PAD)
  const y = Math.max(0, Math.floor(box.y) - PAD)
  const w = Math.ceil(box.w) + PAD * 2
  const h = Math.ceil(box.h) + PAD * 2
  const args = ['-v', 'error']
  if (duration !== undefined) args.push('-ss', String(from), '-t', String(duration))
  // RGB로 바꾼 뒤에 자른다. 4:2:0 영상에서 먼저 자르면 홀수 폭·높이가 짝수로 내려가 프레임 경계가 어긋난다
  args.push(
    '-i', input,
    '-vf', `scale=in_color_matrix=bt601:in_range=tv,format=rgb24,crop=${w}:${h}:${x}:${y}:exact=1`,
    '-f', 'rawvideo', '-',
  )
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn('ffmpeg', args)
    const chunks = []
    ffmpeg.stdout.on('data', (chunk) => chunks.push(chunk))
    ffmpeg.stderr.on('data', (chunk) => process.stderr.write(chunk))
    ffmpeg.on('error', reject)
    ffmpeg.on('close', (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg ${code}`))
      const data = Buffer.concat(chunks)
      const size = w * h * 3
      if (data.length % size !== 0) return reject(new Error(`출력 ${data.length}바이트가 프레임 크기 ${size}의 배수가 아니다`))
      const frames = []
      for (let i = 0; i < data.length; i += size) frames.push(data.subarray(i, i + size))
      const expected = duration === undefined ? 1 : Math.round(duration * FPS)
      if (Math.abs(frames.length - expected) > 1) return reject(new Error(`프레임 ${frames.length}개, 기대 ${expected}개`))
      resolve(frames)
    })
  })
}

/**
 * 한 프레임의 배경 휘도 두 가지.
 * - p5: 어두운 쪽 5% 지점. 글 둘레의 배경이 대체로 어디까지 어두워지는가(판정 기준)
 * - darkest: 가장 어두운 한 점. 어느 획 바로 뒤라도 이보다 어둡지는 않다(엄격한 참고값)
 * 글자 자체는 영상에 없으므로(화면 위에 따로 그린다) 이 영역의 모든 점이 배경이다.
 */
function backgroundLuminance(frame) {
  const values = []
  for (let i = 0; i < frame.length; i += 3) values.push(luminance(frame[i], frame[i + 1], frame[i + 2]))
  values.sort((a, b) => a - b)
  return { p5: values[Math.floor(values.length * 0.05)], darkest: values[0] }
}

function summarize(label, frames, startAt) {
  const measured = frames.map(backgroundLuminance)
  const ratios = measured.map((m) => contrast(m.p5))
  const strict = Math.min(...measured.map((m) => contrast(m.darkest)))
  let worst = 0
  ratios.forEach((ratio, i) => {
    if (ratio < ratios[worst]) worst = i
  })
  const sorted = [...ratios].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  const at = startAt + worst / FPS
  const ok = ratios[worst] >= 4.5
  console.log(
    `${ok ? 'ok  ' : 'FAIL'}  ${label.padEnd(30)} 최소 ${ratios[worst].toFixed(2)} (도입부 ${at.toFixed(2)}초)  중앙값 ${median.toFixed(2)}  가장 어두운 점 ${strict.toFixed(2)}  프레임 ${frames.length}`,
  )
  return ok
}

const boxes = await measureBoxes()
console.log('글이 차지한 자리(1920×1080):', Object.entries(boxes).map(([k, b]) => `${k} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}×${Math.round(b.h)}`).join(' / '))

/** 글 뒤에 불투명한 바탕이 있으면 사진 대신 그 바탕과 잰다 */
async function measure(label, input, box, options, startAt) {
  if (box.background) {
    const ratio = contrast(luminance(...box.background))
    const ok = ratio >= 4.5
    console.log(`${ok ? 'ok  ' : 'FAIL'}  ${label.padEnd(30)} ${ratio.toFixed(2)} (글 뒤의 바탕 rgb(${box.background.join(', ')}))`)
    return ok
  }
  return summarize(label, await readFrames(input, box, options), startAt)
}

// 풀블리드: 도입부 4.0–9.6초 = 영상 0–5.6초. 이름표는 그 내내, 첫 생각은 4.0–8.5초(영상 0–4.5초)
const results = [
  await measure('이름표 (영상 위, 4.0–9.6초)', VIDEO, boxes.nameTag, { from: 0, duration: 5.6 }, 4),
  await measure('첫 생각 (영상 위, 4.0–8.5초)', VIDEO, boxes.thought, { from: 0, duration: 4.5 }, 4),
  // 건너뛰기: 0–4초는 창고 전경, 4.0–9.6초는 영상 위. 그 뒤로는 장부면(종이) 위라 대비가 높다
  await measure('건너뛰기 (창고 전경 위, 0–4초)', WAREHOUSE, boxes.skip, {}, 0),
  await measure('건너뛰기 (영상 위, 4.0–9.6초)', VIDEO, boxes.skip, { from: 0, duration: 5.6 }, 4),
]
console.log(`참고: 먹청과 지면색(#F6F6F3)의 대비 ${contrast(luminance(0xf6, 0xf6, 0xf3)).toFixed(2)}`)
if (results.includes(false)) process.exitCode = 1
