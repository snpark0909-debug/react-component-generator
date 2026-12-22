import { describe, it, expect } from 'vitest';
import { validatePrompt, MAX_PROMPT_LENGTH } from './validatePrompt';

describe('validatePrompt', () => {
  it('입력 길이를 반환한다', () => {
    expect(validatePrompt('안녕하세요').length).toBe(5);
  });

  it('정확히 500자는 유효하다', () => {
    const result = validatePrompt('a'.repeat(MAX_PROMPT_LENGTH));
    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });
});

describe('validatePrompt 초과 입력', () => {
  it('501자는 유효하지 않고 한도를 안내하는 에러 메시지를 반환한다', () => {
    const result = validatePrompt('a'.repeat(MAX_PROMPT_LENGTH + 1));
    expect(result.valid).toBe(false);
    expect(result.error).toBe('프롬프트는 500자까지 입력할 수 있습니다.');
  });

  it('max 인자로 한도를 바꿀 수 있다', () => {
    expect(validatePrompt('abcd', 3).valid).toBe(false);
    expect(validatePrompt('abc', 3).valid).toBe(true);
  });
});
