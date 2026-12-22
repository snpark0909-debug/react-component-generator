// 프로바이더 스트리밍 응답(SSE) 파싱과 클라이언트로 보낼 NDJSON 직렬화를 담당하는 순수 함수들.
// 부수효과가 없어 단위 테스트가 가능하다.

export type Delta = { text?: string; truncated?: boolean; error?: string };

export type SseParser = ((chunk: string) => string[]) & { flush: () => string[] };

function toPayloads(lines: string[]): string[] {
  const payloads: string[] = [];
  for (const line of lines) {
    if (!line.startsWith('data:')) continue;
    const payload = line.slice('data:'.length).trim();
    if (payload && payload !== '[DONE]') payloads.push(payload);
  }
  return payloads;
}

/**
 * SSE 청크를 받아 완결된 `data:` 줄의 페이로드를 반환한다. 청크 경계에서 잘린 줄은 다음 호출로 이월한다.
 * 스트림이 개행 없이 끝나는 경우를 위해 flush()로 남은 버퍼를 처리한다.
 */
export function createSseParser(): SseParser {
  let buffer = '';
  const parse = ((chunk: string) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    return toPayloads(lines);
  }) as SseParser;
  parse.flush = () => {
    const rest = buffer;
    buffer = '';
    return toPayloads([rest]);
  };
  return parse;
}

export function extractAnthropicDelta(data: string): Delta {
  const event = JSON.parse(data) as {
    type?: string;
    delta?: { type?: string; text?: string; stop_reason?: string };
    error?: { type?: string };
  };
  if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
    return { text: event.delta.text ?? '' };
  }
  if (event.type === 'message_delta' && event.delta?.stop_reason === 'max_tokens') {
    return { truncated: true };
  }
  if (event.type === 'error') {
    return { error: `Claude API error: ${event.error?.type ?? 'unknown'}` };
  }
  return {};
}

export function extractGoogleDelta(data: string): Delta {
  const event = JSON.parse(data) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
  };
  const candidate = event.candidates?.[0];
  const text = candidate?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
  const delta: Delta = {};
  if (text) delta.text = text;
  if (candidate?.finishReason === 'MAX_TOKENS') delta.truncated = true;
  return delta;
}

export function encodeEvent(event: unknown): string {
  return `${JSON.stringify(event)}\n`;
}

export const TRUNCATED_MESSAGE = '생성된 코드가 너무 길어 잘렸습니다. 더 간단한 컴포넌트를 요청해주세요.';
export const EMPTY_RESPONSE_MESSAGE = '모델이 빈 응답을 반환했습니다. 다시 시도해주세요.';

/**
 * 프로바이더의 SSE 본문을 끝까지 읽어 delta를 onText로 내보내고 전체 텍스트를 반환한다.
 * 에러/잘림/빈 응답은 예외로 던져 상위(모델 폴백)가 처리하게 한다.
 */
export async function consumeSseStream(
  body: ReadableStream<Uint8Array>,
  extract: (data: string) => Delta,
  onText: (text: string) => void,
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const parse = createSseParser();
  let full = '';

  const handle = (payloads: string[]) => {
    for (const payload of payloads) {
      let delta: Delta;
      try {
        delta = extract(payload);
      } catch {
        // 파싱 에러 메시지에 페이로드가 섞이지 않도록 고정 문구로 바꾼다.
        throw new Error('응답을 해석하지 못했습니다.');
      }
      if (delta.error) throw new Error(delta.error);
      if (delta.text) {
        full += delta.text;
        onText(delta.text);
      }
      if (delta.truncated) throw new Error(TRUNCATED_MESSAGE);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    handle(parse(decoder.decode(value, { stream: true })));
  }
  handle(parse(decoder.decode()));
  handle(parse.flush());

  if (!full) throw new Error(EMPTY_RESPONSE_MESSAGE);
  return full;
}
