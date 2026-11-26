// 배포용 빌드의 연기 시험(M4). 실행: npm run build && npm run smoke  또는  node tools/smoke.mjs <배포 주소>
// 개발 서버가 아니라 dist(또는 배포된 주소)를 연다. 서체·영상·이미지가 실제로 오고, 재생·건너뛰기·확정이
// 되고, 개발용 경로(?frames 등)가 빠졌고, 콘솔 오류가 없는지 본다.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const target = process.argv[2]
// 로컬 dist는 GitHub Pages처럼 하위 경로에 띄운다. 루트에서 시작하는 주소('/media/…')가 남아 있으면
// 그 요청이 404가 되어 아래의 실패한 요청 검사에 걸린다
const LOCAL = { port: 5193, path: '/sub/' }
const server = target
  ? null
  : await preview({ base: LOCAL.path, preview: { port: LOCAL.port, strictPort: true }, logLevel: 'error' })
const base = (target ?? `http://localhost:${LOCAL.port}${LOCAL.path}`).replace(/\/?$/, '/')
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const failedRequests = []

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  // 건너뛰거나 다른 주소로 가면 영상 요소의 blob 읽기가 끊긴다(ERR_ABORTED). 실패가 아니다
  page.on('requestfailed', (r) => {
    const reason = r.failure()?.errorText ?? ''
    if (r.url().startsWith('blob:') || reason.includes('ERR_ABORTED')) return
    failedRequests.push(`${r.url()} ${reason}`)
  })
  page.on('response', (r) => r.status() >= 400 && failedRequests.push(`${r.url()} ${r.status()}`))

  const started = Date.now()
  await page.goto(base)
  await page.getByRole('button', { name: '시작하기' }).waitFor({ timeout: 60_000 })
  const ready = ((Date.now() - started) / 1000).toFixed(1)

  const fonts = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`),
  )
  for (const face of ['Pretendard 400', 'Pretendard 500', 'Pretendard 600', 'MaruBuri 400']) {
    assert.ok(fonts.includes(face), `서체가 오지 않았다: ${face} (${fonts.join(', ')})`)
  }

  await page.getByRole('button', { name: '시작하기' }).click()
  await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 1, null, { timeout: 15_000 })
  await page.getByRole('button', { name: '건너뛰기' }).click()
  await page.locator('.price-row').nth(1).click()
  await page.getByRole('button', { name: '29,000원으로 확정' }).click()
  await page.getByText('이번 주는 29,000원. 주문을 보고 다음 주 가격을 정하자.').waitFor()

  // 개발용 경로는 배포 빌드에 없다: ?frames를 열어도 시작 화면이다
  await page.goto(new URL('?frames', base).href)
  await page.getByRole('button', { name: '시작하기' }).waitFor({ timeout: 60_000 })
  assert.equal(await page.locator('.frames-index').count(), 0, '배포 빌드에 스타일 프레임 목록이 있다')

  assert.deepEqual(failedRequests, [], `실패한 요청: ${failedRequests.join(' / ')}`)
  assert.deepEqual(errors, [], `콘솔 오류: ${errors.join(' / ')}`)
  console.log(`ok    ${base}  시작 버튼까지 ${ready}초, 서체 4종, 재생·건너뛰기·확정, 개발 경로 없음, 오류 없음`)
} catch (error) {
  const requests = failedRequests.length ? `  (실패한 요청: ${failedRequests.join(' / ')})` : ''
  console.log(`FAIL  ${String(error.message).split('\n')[0]}${requests}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server?.close()
}
