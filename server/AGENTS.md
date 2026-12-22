# server/AGENTS.md

## Module Context

Bun 런타임에서 실행되는 AI API 프록시. 프론트(Vite)가 `/api`를 3002 포트로 프록시한다 (`vite.config.ts:9-12`).

## Tech Stack & Constraints

- 런타임은 Bun (`Bun.serve`, `bun --watch`). Node 전용 서버 코드로 바꾸지 않는다.
- 외부 SDK 없이 전역 `fetch`로 Anthropic/Gemini REST를 직접 호출한다 (`index.ts:68,99`). SDK를 추가하기 전에 의도를 확인한다.
- 의존성 없는 순수 로직은 `generator.ts`, `fallback.ts`로 분리한다. `index.ts`는 `Bun.serve`를 모듈 로드 시점에 실행하므로 테스트에서 import하면 포트 3002를 점유한다 (`index.ts:138`).

## Implementation Patterns

- 새 순수 로직은 별도 파일로 분리하고 같은 이름의 `*.test.ts`를 둔다 (`generator.ts`/`generator.test.ts`).
- 모델 폴백은 `withModelFallback(models, attempt)`를 쓴다. 첫 성공을 반환하고 전부 실패하면 마지막 에러를 던진다 (`fallback.ts`).
- 에러 분류는 `err.message`의 상태 코드 문자열(`'503'`, `'429'`)로 한다 (`index.ts:194,201`). 새 외부 호출은 `Xxx API error: <status>` 형식으로 던져야 이 분기에 걸린다.
- 모든 응답은 `CORS_HEADERS`를 포함한다. 새 응답을 만들 때 빠뜨리지 않는다 (`index.ts:51-55` 및 각 `Response.json`).

- 스트리밍: `POST /api/generate/stream`은 NDJSON(`delta`/`reset`/`done`/`error`)을 내려보낸다. SSE 파싱·delta 추출·스트림 소비는 `stream.ts`(순수, 테스트 있음)에, 에러 분류는 `errors.ts`에 둔다. 기존 `/api/generate`(비스트리밍)는 유지한다.
- 스트리밍 경로는 Anthropic도 `max_tokens` 잘림을 에러로 처리한다. 비스트리밍 `callAnthropic`에는 없는 비대칭이므로 바꿀 때 양쪽을 확인한다.
- 스트리밍 중 Google 모델 폴백이 일어나면 `reset` 이벤트로 클라이언트의 누적 코드를 비운다. 클라이언트가 끊으면 `AbortController`로 upstream 호출을 중단한다.

## Testing Strategy

- 전체: `bun run test`. 서버만: `bunx vitest run server`.
- 테스트는 `vitest`(`describe/it/expect`)로 작성한다. `bun test`를 쓰지 않는다. 설정이 `vite.config.ts`의 `test.include`에 있다 (`:20`).
- 외부 API 호출 경로(`callAnthropic`, `callGoogleModel`)와 라우트에는 테스트가 없다. 수정 시 로직을 순수 함수로 빼서 테스트하거나 수동 확인한다.

## Local Golden Rules

- Don't: 시스템 프롬프트(`index.ts:7-48`)의 "import 금지", "TypeScript 문법 금지", "render 호출" 규칙을 약화하지 않는다. 프론트 `react-live` 실행이 이 가정에 의존한다.
- Don't: 에러 응답에 요청 URL이나 키를 포함하지 않는다. Gemini URL에 `key=`가 들어 있다 (`index.ts:99`).
- Do: 모델 ID를 바꿀 때 `GOOGLE_MODELS`(`index.ts:5`) 우선순위 순서를 유지한다. 앞 모델 실패 시 다음 모델로 넘어간다.
- Do: Gemini는 `finishReason === 'MAX_TOKENS'`이면 잘린 코드를 반환하지 않고 에러로 처리한다 (`index.ts:123-125`). 이 검사를 유지한다.
- Don't: 폴백 로직이 모든 에러를 삼킨다는 점을 잊지 않는다. `withModelFallback`은 에러 종류를 구분하지 않고 다음 모델을 시도하므로, 키 오류(401/403)도 재시도된다.
