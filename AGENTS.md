# AGENTS.md

## Operational Commands

- 패키지 매니저/런타임: `bun` 고정 (`bun.lock`). npm/yarn/pnpm 사용 금지.
- 전체 실행(API 3002 + Vite): `bun run dev`
- API 서버만: `bun run server` / 프론트만: `bunx vite`
- 테스트(프론트+서버 전부): `bun run test` (`vitest run`). 단일 파일: `bunx vitest run <경로>`
- 린트: `bun run lint`
- 빌드: `bun run build` (`tsc -b && vite build`)
- 변경 후 최소 검증: `bun run test` 와 `bun run lint`. UI 변경 시 `bun run build` 추가.

## Golden Rules

### Immutable

- API 키는 `.env`(ANTHROPIC_API_KEY, GOOGLE_API_KEY)에만 둔다. 코드/커밋에 하드코딩 금지. `.env`는 `.gitignore`와 `.worktreeinclude`에 등록되어 있다. 읽기·출력·커밋하지 않는다.
- 민감 파일(`.env`, `.env.*`, `*credential*`, `*secret*`, `*.pem`, `*.key`, SSH 키, `.npmrc`, `.aws/`, `.ssh/` 등)은 읽기·수정·복사·출력을 모두 금지한다. `.claude/settings.json`의 `permissions.deny`가 이를 강제한다. 거부되면 다른 도구·스크립트·서브에이전트로 우회하지 말고 사용자에게 알린다. 환경변수 덤프(`printenv`, `env`, `Get-ChildItem Env:`)도 금지한다. 규칙을 바꿀 때는 `permissions.deny`와 이 문서를 함께 수정한다.
- 서버가 `.env` 키의 값을 클라이언트로 내려보내지 않는다. `/api/config`는 존재 여부(boolean)만 반환한다 (`server/index.ts:149-153`). 이 형태를 유지한다.

### Do's & Don'ts

- Do: AI 응답 후처리(코드펜스 제거, `render()` 주입)는 `server/generator.ts`의 순수 함수에 두고 테스트를 함께 수정한다 (`server/generator.test.ts`).
- Do: 프로바이더 목록을 바꾸면 `src/types/index.ts`의 `Provider`, `src/App.tsx`의 `PROVIDER_CONFIG`, `server/index.ts`의 `ENV_KEYS`와 분기를 함께 수정한다. 세 곳이 각자 프로바이더 목록을 갖는다.
- Do: 한국어 UI 문구와 에러 메시지를 유지한다 (`src/App.tsx:55`, `server/index.ts:195-203`).
- Don't: 서버 파일에서 `process.env` 외의 방식으로 키를 읽지 않는다.
- Don't: `server/`를 tsc 대상으로 가정하지 않는다. `tsconfig.app.json:27`은 `src`만, `tsconfig.node.json:25`는 `vite.config.ts`만 포함한다. 서버 타입 오류는 `bun run build`로 잡히지 않는다.

### Team-Specific (코드 근거)

- Hard Constraint: 미리보기는 `react-live`의 `noInline` 모드라 AI 코드에 `render(<X />)` 호출이 반드시 있어야 렌더된다 (`src/components/LivePreview.tsx:14`, `server/generator.ts:13-22`). 코드 생성 경로를 바꿀 때 이 호출 보장을 깨지 않는다.
- Hard Constraint: 생성 코드는 import 없이 전역 `React`를 쓰는 순수 JS여야 한다 (`server/index.ts:11,20` 시스템 프롬프트). 시스템 프롬프트를 수정할 때 이 규칙을 지운다면 `LivePreview`가 실행 불가가 된다.
- Double Defense: `render()` 호출을 프롬프트에서 요구하고(`server/index.ts:12`), 응답 후처리에서도 보정한다 (`server/index.ts:188`). 한쪽만 제거하지 않는다.
- Asymmetry: 프로바이더별 처리가 다르다. Google만 모델 폴백(`server/index.ts:5,135`)과 `MAX_TOKENS` 잘림 검사(`:123`)가 있고, Anthropic 호출(`:68-95`)에는 없다. Anthropic 쪽에 같은 처리를 넣을지 먼저 판단한다.
- Asymmetry: `/api/generate`의 `provider` 기본값은 서버에서 `'anthropic'`(`server/index.ts:161`), 프론트 초기값은 `'google'`(`src/App.tsx:27`)이다. 기본값을 바꿀 때 양쪽을 확인한다.
- Test Boundary: 테스트가 있는 곳은 `server/generator.ts`, `server/fallback.ts`, `src/components/PromptInput.tsx`뿐이다. `server/index.ts`(라우트/외부 API 호출), `App.tsx`, `useComponentGenerator.ts`, `LivePreview.tsx`는 테스트가 없다. 이 영역을 수정하면 수동 확인 또는 테스트 추가가 필요하다.
- Security Boundary: Google 호출은 API 키를 URL 쿼리(`?key=`)로 보낸다 (`server/index.ts:99`). 이 URL이나 fetch 에러 객체를 로그/응답에 그대로 노출하지 않는다.
- Security Boundary: CORS가 `*`로 열려 있다 (`server/index.ts:52`). 로컬 개발 전용 가정이며, 배포 시 제한이 선행되어야 한다. 이 상태에서 키를 반환하는 엔드포인트를 추가하지 않는다.

### Review Gate

- 코드를 생성·수정하는 작업을 끝내면 사용자에게 완료를 보고하기 전에 `evaluator` 서브 에이전트(`.claude/agents/evaluator.md`)를 호출한다. 프롬프트에 변경한 파일 경로 목록과 작업 요구사항을 넘긴다.
- `evaluator`는 읽기 전용이며 코드를 틀렸다고 가정하고 평가한다. 판정이 `불합격`이면 지적을 검토해 타당한 것을 고치고 다시 호출한다. 타당하지 않다고 판단한 지적은 근거와 함께 사용자에게 알린다.
- 문서·설정·문구만 바꾼 변경처럼 코드 로직이 없는 작업은 생략할 수 있다.

## Project Context

- 목적: 프롬프트로 React 컴포넌트를 생성하고 즉시 미리보기/코드 확인.
- Stack: React 19, TypeScript, Vite, react-live, Bun(API 프록시), Vitest + Testing Library.
- 서버 전용 규칙은 `server/AGENTS.md` 참고.

## Standards & References

- 기존 문서: `README.md` (실행 방법, 기능).
- 린트: `eslint.config.js` (typescript-eslint, react-hooks, react-refresh).
- 스타일: `src/App.css`의 CSS 변수 기반 테마. 라이트/다크는 `:root[data-theme='dark']`에서 변수만 덮어쓴다. 색을 하드코딩하지 않고 변수를 추가한다.
- 커밋: `.claude/skills/commit/SKILL.md` 컨벤션 (`feat|fix|refactor|chore: 한국어 요약`).
- Maintenance Policy: 이 문서의 규칙과 코드가 어긋나면 작업 중에 발견한 즉시 업데이트를 제안한다. 인용한 라인 번호는 코드 수정 시 쉽게 틀어지므로 파일/심볼 기준으로 재확인한다.

## Context Map

- **[API 서버/AI 호출 수정](./server/AGENTS.md)** — `server/` 하위 라우트, 프로바이더 호출, 응답 정규화 작업 시.
