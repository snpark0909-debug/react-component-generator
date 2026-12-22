import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { STORAGE_KEYS } from './utils/storageKeys';
import { ndjsonResponse } from './test/streamResponse';

function mockFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/config') {
        return { ok: true, json: async () => ({ envKeys: { anthropic: false, google: false } }) };
      }
      return ndjsonResponse([{ type: 'done', code: 'render(<div>결과</div>)' }]);
    }),
  );
}

const readStored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');

describe('App 상태 유지 (localStorage)', () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('저장된 Provider로 시작한다', () => {
    localStorage.setItem(STORAGE_KEYS.provider, JSON.stringify('anthropic'));
    render(<App />);
    expect(screen.getByLabelText('Provider')).toHaveValue('anthropic');
  });

  it('Provider를 바꾸면 저장되고 새로고침(재마운트) 후에도 유지된다', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.selectOptions(screen.getByLabelText('Provider'), 'anthropic');
    expect(readStored(STORAGE_KEYS.provider)).toBe('anthropic');

    unmount();
    render(<App />);
    expect(screen.getByLabelText('Provider')).toHaveValue('anthropic');
  });

  it('API 키는 Provider별로 저장되고 재마운트 후 복원된다', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.type(screen.getByLabelText('API Key'), 'google-key');
    await user.selectOptions(screen.getByLabelText('Provider'), 'anthropic');
    expect(screen.getByLabelText('API Key')).toHaveValue('');
    await user.type(screen.getByLabelText('API Key'), 'claude-key');

    expect(readStored(STORAGE_KEYS.apiKeys)).toEqual({ google: 'google-key', anthropic: 'claude-key' });

    unmount();
    render(<App />);
    expect(screen.getByLabelText('Provider')).toHaveValue('anthropic');
    expect(screen.getByLabelText('API Key')).toHaveValue('claude-key');
    await user.selectOptions(screen.getByLabelText('Provider'), 'google');
    expect(screen.getByLabelText('API Key')).toHaveValue('google-key');
  });

  it('생성한 프롬프트가 히스토리에 저장되고, 생성된 컴포넌트도 재마운트 후 유지된다', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.type(screen.getByLabelText('API Key'), 'k');
    await user.type(screen.getByRole('textbox', { name: '' }), '로그인 폼');
    await user.click(screen.getByRole('button', { name: '컴포넌트 생성' }));

    await waitFor(() => expect(readStored(STORAGE_KEYS.promptHistory)).toEqual(['로그인 폼']));
    await waitFor(() => expect(readStored(STORAGE_KEYS.components)).toHaveLength(1));

    unmount();
    render(<App />);
    const history = screen.getByRole('group', { name: '최근 프롬프트' });
    expect(history).toHaveTextContent('로그인 폼');
    expect(screen.getByText('생성된 컴포넌트')).toBeInTheDocument();
  });
});
