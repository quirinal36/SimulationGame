// 빌드 전에 dist를 비운다. 실행: npm run build 가 부른다.
// 이 PC(Node 23, 경로에 '문서')에서는 fs.rmSync(dir, { recursive: true })와 Vite의 emptyOutDir가
// 오류 없이 아무것도 지우지 않았다. 그래서 파일을 하나씩 지우고 빈 폴더를 지운다.
import { existsSync, readdirSync, rmdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'

function remove(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) remove(path)
    else unlinkSync(path)
  }
  rmdirSync(dir)
}

if (existsSync('dist')) remove('dist')
if (existsSync('dist')) {
  console.error('dist를 지우지 못했다')
  process.exitCode = 1
}
