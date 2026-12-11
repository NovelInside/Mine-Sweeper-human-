# Mine Sweeper

**A CAMPAIGN OF SILENCE**

오픈소스 지뢰찾기를 변형한 가상의 반전 캠페인 게임이다.

> 누군가의 한 걸음이 다른 누군가에게는 길이 된다.

## 실행

제작자 승인 및 배포 후 브라우저에서 바로 플레이할 수 있다. [공개 게임](https://novelinside.github.io/Mine-Sweeper-human-/)

이 디렉터리에서 `python -m http.server 8000`을 실행하고 브라우저로 `http://localhost:8000/`을 연다. GitHub Pages에서도 같은 상대 경로로 모듈을 읽는다. 오프라인으로 플레이하려면 `standalone.html`을 연다. 타이틀에서 **캠페인 시작**을 누르고 도입부를 읽은 뒤 작전 지도로 이동한다.

게임 진입점은 `app.js`다. 보드 규칙은 `src/rules.js`, 캠페인 진행은 `src/campaign.js`, 전장 설정과 지도 좌표는 `src/maps.js`에서 수정한다. 화면과 입력은 `src/renderer.js`와 `src/ui.js`, 이동 시간과 효과음은 `src/animation.js`와 `src/audio.js`에서 관리한다.

### 첫 전장 편집

`src/maps/southern-border.js`의 `layout`이 남부 국경의 원본이다. 위에서 아래로 북쪽에서 남쪽까지 5행을 작성하고 각 행에 5칸을 넣는다. 후속 전장은 `src/maps.js`에서 각각의 `width`, `height`, `layout`을 정의한다. `.`은 안전 칸, `#`은 위험 칸이다. 마지막 행의 안전 칸에서 첫 행의 안전 칸까지 상하좌우로 이어지는 경로가 필요하다. 전장을 열 때 엔진이 규격과 경로를 검사한다. 배치를 바꾸면 브라우저 회귀 테스트의 플레이 경로도 확인한다.

세 전장은 전체 배경에 별도 격자를 그린다. 첫 전장의 좌표는 `assets/rework/manifest.json`, 산악지대와 수도의 좌표는 `assets/rework/scenes-extension.json`에 있다. 캠페인을 시작하면 제작자가 업로드한 내장 음원 9개가 별도 파일 선택 없이 재생된다. 음량 설정에서는 재생 진단과 로컬 Ogg 9종 교체를 지원한다. [오디오 가이드](docs/AUDIO_GUIDE.md)

## 검증 및 단일 파일판 빌드

- Node.js 18 이상에서 `npm test`로 규칙·캠페인·이동 시간 테스트를 실행한다.
- 위 정적 서버를 실행한 뒤 Python Playwright와 Chromium이 설치된 환경에서 `python tests/browser_smoke.py http://localhost:8000/index.html`을 실행한다. 단일 파일판은 같은 명령의 파일명을 `standalone.html`로 바꿔 검사한다.
- 아트 검사는 `python tests/browser_art.py http://localhost:8000/index.html`을 사용한다. `--captures 경로`를 추가하면 첫 전장과 방향 전환·귀환 장면을 PNG로 저장한다. 브라우저 플레이 및 아트 검사는 두 HTML판에서 각각 실행한다.
- 소스, 에셋 또는 CSS 변경 후 `npm ci`와 `npm run build:standalone`으로 배포용 `standalone.html`을 갱신한다. esbuild는 단일 파일판을 만드는 개발 도구다.

## GitHub Pages 배포

저장소 관리자가 **Settings → Pages → Build and deployment → Source → GitHub Actions**를 선택한다. 제작자가 PR을 검수하고 main에 병합하면 **Game tests**가 단위·브라우저 검사에 사용한 파일 묶음을 배포한다. PR 실행에서는 테스트만 수행한다. Pages 설정을 병합 뒤에 켠 경우 **Actions → Game tests → Run workflow → main**에서 다시 실행한다. **Publish to GitHub Pages**에서 공개 주소 확인 결과를 볼 수 있다.

Pages 루트에는 일반판, 단일 파일판, 게임 모듈, 매니페스트가 지정한 그림과 내장 음원, 원작 라이선스가 들어간다. 이전 합성 배경, 시안, 검수 캡처는 개발 기록으로 저장소에 보관한다.

## 개발
- [AI 개발 지침](AGENTS.md)
- [게임 기획](docs/GAME_DESIGN.md)
- [아트 가이드](docs/ART_GUIDE.md)
- [오디오 가이드](docs/AUDIO_GUIDE.md)
- [작업 목록](docs/BACKLOG.md)
- [작업 요청 양식](docs/PROMPT_TEMPLATE.md)
- [에셋 출처](docs/ASSET_REGISTER.md)
- [제품설명서](제품설명서.md)
- [개발 기록](개발과정.md)

원작: https://github.com/kubowania/minesweeper (Ania Kubow, MIT). 원본은 `upstream/`, 라이선스는 `LICENSE`에 보존한다.

주의: docs의 새 기획은 제안 및 향후 작업이며 현재 구현 완료를 뜻하지 않는다. 실제 전쟁이나 국가와 무관한 가상 작품이다.
