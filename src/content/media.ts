// public/의 사진과 영상 주소. Vite의 base(vite.config.ts의 './')를 앞에 붙여, 배포 주소가
// 도메인 루트(Vercel, 미리보기)여도 하위 경로(GitHub Pages의 /<저장소 이름>/)여도 맞게 한다.
// 서체는 index.html과 tokens.css에 '/fonts/…'로 적어 두면 빌드가 base에 맞게 고친다
const base = import.meta.env.BASE_URL

export const media = {
  warehouse: `${base}media/warehouse-wide.webp`,
  tray: `${base}media/product-tray.webp`,
  video: `${base}media/sohee-intro.mp4`,
  poster: `${base}media/sohee-intro.poster.webp`,
}
