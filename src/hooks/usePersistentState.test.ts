import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePersistentState } from './usePersistentState';

const isString = (v: unknown): v is string => typeof v === 'string';

describe('usePersistentState', () => {
  beforeEach(() => localStorage.clear());

  it('저장된 값이 없으면 초기값을 사용한다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'init', isString));
    expect(result.current[0]).toBe('init');
  });

  it('저장된 값이 있으면 그 값으로 시작한다', () => {
    localStorage.setItem('k', JSON.stringify('saved'));
    const { result } = renderHook(() => usePersistentState('k', 'init', isString));
    expect(result.current[0]).toBe('saved');
  });

  it('값을 바꾸면 localStorage에도 저장된다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'init', isString));
    act(() => result.current[1]('changed'));
    expect(result.current[0]).toBe('changed');
    expect(JSON.parse(localStorage.getItem('k')!)).toBe('changed');
  });

  it('저장된 값이 유효하지 않으면 초기값을 사용한다', () => {
    localStorage.setItem('k', JSON.stringify(42));
    const { result } = renderHook(() => usePersistentState('k', 'init', isString));
    expect(result.current[0]).toBe('init');
  });
});
