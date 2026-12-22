import { describe, expect, it } from 'vitest';
import { createNdjsonParser } from './ndjson';

describe('createNdjsonParser', () => {
  it('완결된 줄을 JSON 객체로 파싱한다', () => {
    const parse = createNdjsonParser();
    expect(parse('{"type":"delta","text":"a"}\n')).toEqual([{ type: 'delta', text: 'a' }]);
  });

  it('한 청크에 여러 줄이 있으면 모두 반환한다', () => {
    const parse = createNdjsonParser();
    expect(parse('{"n":1}\n{"n":2}\n')).toEqual([{ n: 1 }, { n: 2 }]);
  });

  it('청크 경계에서 잘린 줄은 다음 청크와 이어 붙인다', () => {
    const parse = createNdjsonParser();
    expect(parse('{"type":"del')).toEqual([]);
    expect(parse('ta","text":"a"}\n')).toEqual([{ type: 'delta', text: 'a' }]);
  });

  it('빈 줄은 무시한다', () => {
    const parse = createNdjsonParser();
    expect(parse('\n{"n":1}\n\n')).toEqual([{ n: 1 }]);
  });
});
