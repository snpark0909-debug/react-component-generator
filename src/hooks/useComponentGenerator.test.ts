import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useComponentGenerator } from './useComponentGenerator';
import { STORAGE_KEYS } from '../utils/storageKeys';
import { ndjsonResponse } from '../test/streamResponse';

const stored = (id: string) => ({
  id,
  prompt: `프롬프트 ${id}`,
  code: 'render(<div />)',
  createdAt: '2026-01-02T03:04:05.000Z',
});

describe('useComponentGenerator 영속성', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('저장된 컴포넌트 목록으로 시작하고 createdAt은 Date로 복원된다', () => {
    localStorage.setItem(STORAGE_KEYS.components, JSON.stringify([stored('a'), stored('b')]));
    const { result } = renderHook(() => useComponentGenerator());
    expect(result.current.components.map((c) => c.id)).toEqual(['a', 'b']);
    expect(result.current.components[0].createdAt).toBeInstanceOf(Date);
  });

  it('생성에 성공하면 새 컴포넌트가 localStorage에 저장된다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => ndjsonResponse([{ type: 'done', code: 'render(<b />)' }])),
    );
    const { result } = renderHook(() => useComponentGenerator());
    await act(async () => {
      await result.current.generate('굵은 글씨', undefined, 'google');
    });
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.components)!);
      expect(saved).toHaveLength(1);
      expect(saved[0]).toMatchObject({ prompt: '굵은 글씨', code: 'render(<b />)' });
    });
  });

  it('삭제하면 저장된 목록에서도 빠진다', async () => {
    localStorage.setItem(STORAGE_KEYS.components, JSON.stringify([stored('a'), stored('b')]));
    const { result } = renderHook(() => useComponentGenerator());
    act(() => result.current.removeComponent('a'));
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.components)!);
      expect(saved.map((c: { id: string }) => c.id)).toEqual(['b']);
    });
  });

  it('전체 삭제하면 저장된 목록도 비워진다', async () => {
    localStorage.setItem(STORAGE_KEYS.components, JSON.stringify([stored('a')]));
    const { result } = renderHook(() => useComponentGenerator());
    act(() => result.current.clearAll());
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.components)!)).toEqual([]);
    });
  });
});
