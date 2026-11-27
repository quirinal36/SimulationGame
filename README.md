# 비즈니스 운영 시뮬레이션

작은 창고 겸 사무실에서 온라인 가게를 꾸리는 경영 시뮬레이션의 2D 초안입니다. 플레이어는 대표 소희가 되어 30초 도입부를 보고, 첫 상품의 판매가를 정합니다.

**플레이:** <https://quirinal36.github.io/SimulationGame/>

- 소리가 납니다. 낮은 실내음과 확정할 때의 클릭이고, 소희의 목소리는 없습니다.
- 도입부는 건너뛸 수 있습니다. 영상이 재생되지 않으면 글로 진행할 수 있습니다.
- 키보드만으로도 끝까지 갈 수 있습니다.

## 지금 들어 있는 것

시작 화면 → 30초 도입부(창고 전경 4초, 소희 영상 26초) → 판매가 선택과 확정 → 처음부터 다시 보기. 1주차 결산 장부는 정적 시안만 있습니다(개발 서버의 `?frame=08-settlement`).

15분 전체 플레이의 나머지는 아직 없습니다. 계획과 결정, 검수 기록은 [docs/PLAN.md](docs/PLAN.md)에 있습니다.

## 실행

Node 20.19 이상이 필요합니다.

```sh
npm ci
npm run dev       # http://localhost:5173
npm run build     # dist/에 배포용 빌드
npm run preview   # 빌드한 dist 보기
```

개발 서버 주소에 `?frames`를 붙이면 스타일 프레임 목록이 나옵니다.

## 검사

| 명령 | 하는 일 |
|---|---|
| `npm run test:unit` | 가격, 타임라인, 시계, 게임 상태, 결산의 단위 테스트 |
| `npm run test:e2e` | 브라우저에서 30초 타이밍, 탭 숨기기, 실패 처리, 키보드 조작, 두 해상도의 배치 |
| `npm run smoke` | 배포용 빌드를 하위 경로에 띄워 하는 연기 시험. 배포된 주소는 `node tools/smoke.mjs <주소>` |
| `npm run frames` | 스타일 프레임을 1920×1080과 1280×720으로 캡처해 `docs/frames/`에 저장 |
| `npm run contrast` | 사진·영상 위 글자의 명도 대비 측정(ffmpeg 필요) |
| `npm run levels` | 실내음과 클릭의 소리 크기 측정 |

브라우저를 쓰는 검사는 Playwright로, 설치된 Chrome을 엽니다.

## 배포

`main`에 올리면 GitHub Actions가 단위 테스트와 빌드를 거쳐 GitHub Pages에 배포합니다([.github/workflows/pages.yml](.github/workflows/pages.yml)). 빌드 안의 주소는 모두 상대 경로라서, 같은 빌드가 Vercel처럼 도메인 루트에서도 돕니다([vercel.json](vercel.json)).

## 구조

```
src/content/       문구, 도입부 큐 시트, 미디어 주소
src/game/          화면과 무관한 규칙(가격, 게임 상태, 결산)
src/presentation/  타임라인, 시계, 선로딩, Web Audio
src/stage/         재생 흐름(Player, IntroRun, Scene)
src/ui/            장부면과 화면 부품
src/dev/           스타일 프레임과 스크러버(개발 서버에서만)
public/            배포되는 영상, 사진, 서체
assets-src/        원본 사진·영상과 생성 프롬프트
tools/             테스트와 측정, 영상 배포본 만들기(tools/media/)
docs/              계획서, 시안, 캡처
```

## 자료와 라이선스

- 서체: Pretendard([SIL OFL 1.1](public/fonts/LICENSE-Pretendard.txt)), 마루 부리(NAVER, [SIL OFL 1.1](public/fonts/LICENSE-MaruBuri.txt))
- 소희 영상은 HeyGen으로, 창고와 트레이 사진은 Codex의 이미지 생성으로 만들었습니다.
