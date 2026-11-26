// 스타일 프레임을 1920×1080과 1280×720에서 캡처해 docs/frames/에 둔다.
// 실행: npm run frames  (설치된 Google Chrome을 쓴다)
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const PORT = 5199
const SIZES = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
]

const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = `http://localhost:${PORT}`
const browser = await chromium.launch({ channel: 'chrome' })
const problems = []

try {
  const index = await browser.newPage()
  await index.goto(`${base}/?frames`)
  await index.waitForFunction(() => Array.isArray(window.__frameIds))
  const ids = await index.evaluate(() => window.__frameIds)
  await index.close()

  for (const size of SIZES) {
    const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1 })
    const page = await context.newPage()
    page.on('console', (msg) => {
      if (msg.type() === 'error') problems.push(`[${size.width}] console: ${msg.text()}`)
    })
    page.on('pageerror', (err) => problems.push(`[${size.width}] page error: ${err.message}`))

    const dir = path.join('docs', 'frames', `${size.width}x${size.height}`)
    await mkdir(dir, { recursive: true })
    for (const id of ids) {
      await page.goto(`${base}/?frame=${id}`)
      await page.waitForFunction(() => window.__frameReady === true, null, { timeout: 30_000 })
      await page.screenshot({ path: path.join(dir, `${id}.png`) })
      console.log(`${size.width}x${size.height}  ${id}`)
    }
    await context.close()
  }
} finally {
  await browser.close()
  await server.close()
}

if (problems.length) {
  console.log('\nproblems:')
  for (const p of problems) console.log(`  ${p}`)
  process.exitCode = 1
}
