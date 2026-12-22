import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadStored, saveStored } from './storage';

const isString = (v: unknown): v is string => typeof v === 'string';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('저장된 값이 없으면 fallback을 반환한다', () => {
    expect(loadStored('k', 'default', isString)).toBe('default');
  });

  it('저장한 값을 그대로 다시 읽는다', () => {
    saveStored('k', 'hello');
    expect(loadStored('k', 'default', isString)).toBe('hello');
  });

  it('JSON이 깨져 있으면 fallback을 반환한다', () => {
    localStorage.setItem('k', '{broken');
    expect(loadStored('k', 'default', isString)).toBe('default');
  });

  it('검증을 통과하지 못하는 값이면 fallback을 반환한다', () => {
    localStorage.setItem('k', JSON.stringify(123));
    expect(loadStored('k', 'default', isString)).toBe('default');
  });

  it('저장소가 쓰기를 거부해도 예외를 던지지 않는다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => saveStored('k', 'v')).not.toThrow();
  });
});
