import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './': 빌드한 주소를 모두 상대 경로로 적는다. 같은 dist가 도메인 루트(Vercel, 미리보기)에서도
// GitHub Pages의 하위 경로(/<저장소 이름>/)에서도 돈다. JS에서 public/ 파일을 가리킬 때는
// import.meta.env.BASE_URL을 앞에 붙인다(src/content/media.ts)
// dist는 빌드 전에 tools/clean.mjs가 비운다. 이 PC에서는 Vite의 기본 비우기가 조용히 실패했다
export default defineConfig({
  base: './',
  plugins: [react()],
})
