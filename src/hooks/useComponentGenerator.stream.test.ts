import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useComponentGenerator } from './useComponentGenerator';

const encoder = new TextEncoder();
const line = (event: object) => encoder.encode(`${JSON.stringify(event)}\n`);

/** 테스트가 청크를 직접 밀어 넣을 수 있는 스트리밍 응답을 만든다. */
function controlledStream() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  return {
    response: { ok: true, body },
    push: (event: object) => controller.enqueue(line(event)),
    close: () => controller.close(),
  };
}

describe('useComponentGenerator 스트리밍', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('스트리밍 엔드포인트로 요청한다', async () => {
    const stream = controlledStream();
    const fetchMock = vi.fn().mockResolvedValue(stream.response);
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useComponentGenerator());

    act(() => void result.current.generate('버튼', undefined, 'google'));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    expect(fetchMock.mock.calls[0][0]).toBe('/api/generate/stream');
    stream.close();
  });

  it('delta를 받을 때마다 streamingCode가 누적된다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => void result.current.generate('버튼', undefined, 'google'));
    stream.push({ type: 'delta', text: 'const A' });
    await waitFor(() => expect(result.current.streamingCode).toBe('const A'));
    stream.push({ type: 'delta', text: ' = 1;' });
    await waitFor(() => expect(result.current.streamingCode).toBe('const A = 1;'));
    expect(result.current.isLoading).toBe(true);

    stream.close();
  });

  it('done 이벤트를 받으면 최종 코드로 컴포넌트를 추가하고 streamingCode를 비운다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => void result.current.generate('버튼', undefined, 'google'));
    stream.push({ type: 'delta', text: 'const A = 1;' });
    stream.push({ type: 'done', code: 'const A = 1;\n\nrender(<A />);' });
    stream.close();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.components).toHaveLength(1);
    expect(result.current.components[0]).toMatchObject({
      prompt: '버튼',
      code: 'const A = 1;\n\nrender(<A />);',
    });
    expect(result.current.streamingCode).toBe('');
  });

  it('reset 이벤트를 받으면 지금까지 누적한 코드를 비운다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => void result.current.generate('버튼', undefined, 'google'));
    stream.push({ type: 'delta', text: '이전 모델 출력' });
    await waitFor(() => expect(result.current.streamingCode).toBe('이전 모델 출력'));
    stream.push({ type: 'reset' });
    await waitFor(() => expect(result.current.streamingCode).toBe(''));

    stream.close();
  });

  it('error 이벤트를 받으면 에러를 표시하고 컴포넌트를 추가하지 않는다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => void result.current.generate('버튼', undefined, 'google'));
    stream.push({ type: 'delta', text: 'const A' });
    stream.push({ type: 'error', error: '요청이 너무 많습니다.' });
    stream.close();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBe('요청이 너무 많습니다.');
    expect(result.current.components).toHaveLength(0);
    expect(result.current.streamingCode).toBe('');
  });

  it('스트림 시작 전 HTTP 에러는 응답 본문의 error를 표시한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'API key is required' }) }),
    );
    const { result } = renderHook(() => useComponentGenerator());

    await act(async () => {
      await result.current.generate('버튼', undefined, 'google');
    });

    expect(result.current.error).toBe('API key is required');
    expect(result.current.isLoading).toBe(false);
  });

  it('done 없이 스트림이 끝나면 에러로 처리한다', async () => {
    const stream = controlledStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => void result.current.generate('버튼', undefined, 'google'));
    stream.push({ type: 'delta', text: 'const A' });
    stream.close();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBe('응답이 중간에 끊겼습니다. 다시 시도해주세요.');
    expect(result.current.components).toHaveLength(0);
  });
});
