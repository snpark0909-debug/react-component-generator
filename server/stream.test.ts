// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  EMPTY_RESPONSE_MESSAGE,
  TRUNCATED_MESSAGE,
  consumeSseStream,
  createSseParser,
  encodeEvent,
  extractAnthropicDelta,
  extractGoogleDelta,
} from './stream';

describe('createSseParser', () => {
  it('완결된 data 줄에서 페이로드를 꺼낸다', () => {
    const parse = createSseParser();
    expect(parse('data: {"a":1}\n\n')).toEqual(['{"a":1}']);
  });

  it('청크 경계에서 잘린 줄은 다음 청크와 이어 붙인다', () => {
    const parse = createSseParser();
    expect(parse('data: {"a"')).toEqual([]);
    expect(parse(':1}\n\ndata: {"b":2}\n\n')).toEqual(['{"a":1}', '{"b":2}']);
  });

  it('data로 시작하지 않는 줄(event:, 주석)은 무시한다', () => {
    const parse = createSseParser();
    expect(parse('event: content_block_delta\ndata: {"a":1}\n\n: ping\n\n')).toEqual(['{"a":1}']);
  });

  it('CRLF 줄바꿈도 처리한다', () => {
    const parse = createSseParser();
    expect(parse('data: {"a":1}\r\n\r\n')).toEqual(['{"a":1}']);
  });

  it('[DONE] 신호는 건너뛴다', () => {
    const parse = createSseParser();
    expect(parse('data: [DONE]\n\n')).toEqual([]);
  });
});

describe('extractAnthropicDelta', () => {
  it('content_block_delta의 text_delta 텍스트를 반환한다', () => {
    const data = JSON.stringify({
      type: 'content_block_delta',
      delta: { type: 'text_delta', text: 'const A' },
    });
    expect(extractAnthropicDelta(data)).toEqual({ text: 'const A' });
  });

  it('텍스트가 없는 이벤트는 빈 결과를 반환한다', () => {
    expect(extractAnthropicDelta(JSON.stringify({ type: 'message_start' }))).toEqual({});
  });

  it('stop_reason이 max_tokens이면 truncated를 표시한다', () => {
    const data = JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'max_tokens' } });
    expect(extractAnthropicDelta(data)).toEqual({ truncated: true });
  });

  it('error 이벤트는 메시지와 함께 에러를 반환한다', () => {
    const data = JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'x' } });
    expect(extractAnthropicDelta(data)).toEqual({ error: 'Claude API error: overloaded_error' });
  });
});

describe('extractGoogleDelta', () => {
  it('candidates의 parts 텍스트를 이어 붙여 반환한다', () => {
    const data = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'const ' }, { text: 'A' }] } }],
    });
    expect(extractGoogleDelta(data)).toEqual({ text: 'const A' });
  });

  it('finishReason이 MAX_TOKENS이면 truncated를 표시한다', () => {
    const data = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'x' }] }, finishReason: 'MAX_TOKENS' }],
    });
    expect(extractGoogleDelta(data)).toEqual({ text: 'x', truncated: true });
  });

  it('텍스트가 없으면 빈 결과를 반환한다', () => {
    expect(extractGoogleDelta(JSON.stringify({ candidates: [{}] }))).toEqual({});
  });
});

describe('encodeEvent', () => {
  it('이벤트를 JSON 한 줄(NDJSON)로 직렬화한다', () => {
    expect(encodeEvent({ type: 'delta', text: 'a\nb' })).toBe('{"type":"delta","text":"a\\nb"}\n');
  });
});

describe('createSseParser flush', () => {
  it('개행 없이 끝난 마지막 data 줄은 flush로 꺼낸다', () => {
    const parse = createSseParser();
    expect(parse('data: {"a":1}')).toEqual([]);
    expect(parse.flush()).toEqual(['{"a":1}']);
  });

  it('flush할 내용이 없으면 빈 배열을 반환한다', () => {
    const parse = createSseParser();
    parse('data: {"a":1}\n\n');
    expect(parse.flush()).toEqual([]);
  });
});

const encoder = new TextEncoder();
function bodyOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}
const googleEvent = (text: string, finishReason?: string) =>
  `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason }] })}\n\n`;

describe('consumeSseStream', () => {
  it('delta 텍스트를 onText로 전달하고 전체 텍스트를 반환한다', async () => {
    const seen: string[] = [];
    const full = await consumeSseStream(
      bodyOf([encoder.encode(googleEvent('const ') + googleEvent('A'))]),
      extractGoogleDelta,
      (t) => seen.push(t),
    );
    expect(full).toBe('const A');
    expect(seen).toEqual(['const ', 'A']);
  });

  it('한글 멀티바이트 문자가 청크 경계에서 쪼개져도 복원한다', async () => {
    const bytes = encoder.encode(googleEvent('가나다'));
    const cut = bytes.indexOf(0xea) + 1; // '가'(0xEA 0xB0 0x80)의 첫 바이트 직후
    const full = await consumeSseStream(
      bodyOf([bytes.slice(0, cut), bytes.slice(cut)]),
      extractGoogleDelta,
      () => {},
    );
    expect(full).toBe('가나다');
  });

  it('개행 없이 끝난 마지막 이벤트의 잘림 표시도 놓치지 않는다', async () => {
    const last = googleEvent('x', 'MAX_TOKENS').trimEnd();
    await expect(
      consumeSseStream(bodyOf([encoder.encode(last)]), extractGoogleDelta, () => {}),
    ).rejects.toThrow(TRUNCATED_MESSAGE);
  });

  it('텍스트가 하나도 없으면 에러로 처리한다', async () => {
    await expect(
      consumeSseStream(bodyOf([encoder.encode('data: {"candidates":[{}]}\n\n')]), extractGoogleDelta, () => {}),
    ).rejects.toThrow(EMPTY_RESPONSE_MESSAGE);
  });

  it('extract가 보고한 error는 그대로 던진다', async () => {
    const body = bodyOf([encoder.encode('data: {"type":"error","error":{"type":"overloaded_error"}}\n\n')]);
    await expect(consumeSseStream(body, extractAnthropicDelta, () => {})).rejects.toThrow(
      'Claude API error: overloaded_error',
    );
  });

  it('JSON 파싱에 실패하면 페이로드를 노출하지 않는 한국어 에러를 던진다', async () => {
    const body = bodyOf([encoder.encode('data: {secret-ish-garbage\n\n')]);
    const result = consumeSseStream(body, extractGoogleDelta, () => {});
    await expect(result).rejects.toThrow('응답을 해석하지 못했습니다.');
    await expect(result).rejects.not.toThrow(/garbage/);
  });
});
