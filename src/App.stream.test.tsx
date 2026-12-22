import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

const encoder = new TextEncoder();
const line = (event: object) => encoder.encode(`${JSON.stringify(event)}\n`);

function mockStreamingFetch() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/config') {
        return { ok: true, json: async () => ({ envKeys: { anthropic: false, google: true } }) };
      }
      return { ok: true, body };
    }),
  );
  return {
    push: (event: object) => controller.enqueue(line(event)),
    close: () => controller.close(),
  };
}

describe('App 스트리밍 UX', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('생성이 시작되면 생성된 컴포넌트 섹션의 코드 탭에 응답이 실시간으로 표시된다', async () => {
    const stream = mockStreamingFetch();
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByPlaceholderText(/고객 목록 테이블/), '버튼 하나');
    await user.click(screen.getByRole('button', { name: '컴포넌트 생성' }));

    expect(await screen.findByText('생성된 컴포넌트')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '코드' })).toHaveClass('tab--active');

    stream.push({ type: 'delta', text: 'const Btn = () => ' });
    expect(await screen.findByText(/const Btn = \(\) =>/)).toBeInTheDocument();

    stream.push({ type: 'delta', text: '<button>hi</button>;' });
    expect(await screen.findByText(/<button>hi<\/button>;/)).toBeInTheDocument();

    stream.close();
  });

  it('생성이 완료되면 미리보기 탭으로 전환된다', async () => {
    const stream = mockStreamingFetch();
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByPlaceholderText(/고객 목록 테이블/), '버튼 하나');
    await user.click(screen.getByRole('button', { name: '컴포넌트 생성' }));
    await screen.findByText('생성된 컴포넌트');

    stream.push({ type: 'delta', text: 'const Btn = () => <b>완성</b>;' });
    stream.push({ type: 'done', code: 'const Btn = () => <b>완성</b>;\n\nrender(<Btn />);' });
    stream.close();

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '미리보기' })).toHaveClass('tab--active'),
    );
    expect(screen.getByRole('button', { name: '미리보기' })).toBeEnabled();
  });
});
