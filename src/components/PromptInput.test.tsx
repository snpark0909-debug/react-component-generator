import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PromptInput } from './PromptInput';

describe('PromptInput', () => {
  it('프롬프트가 비어 있으면 생성 버튼이 비활성이다', () => {
    render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
    expect(screen.getByRole('button', { name: '컴포넌트 생성' })).toBeDisabled();
  });

  it('입력하면 버튼이 활성화되고 클릭 시 입력값으로 onGenerate가 호출된다', async () => {
    const onGenerate = vi.fn();
    const user = userEvent.setup();
    render(<PromptInput onGenerate={onGenerate} isLoading={false} />);

    await user.type(screen.getByRole('textbox'), '프로필 카드');
    const submit = screen.getByRole('button', { name: '컴포넌트 생성' });
    expect(submit).toBeEnabled();

    await user.click(submit);
    expect(onGenerate).toHaveBeenCalledWith('프로필 카드');
  });

  it('로딩 중에는 생성 버튼이 비활성이고 "생성 중..." 을 보여준다', () => {
    render(<PromptInput onGenerate={vi.fn()} isLoading={true} />);
    expect(screen.getByRole('button', { name: '생성 중...' })).toBeDisabled();
  });
});

describe('PromptInput 길이 제한', () => {
  it('현재 글자 수를 "n / 500" 형식으로 보여준다', async () => {
    const user = userEvent.setup();
    render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
    expect(screen.getByText('0 / 500')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox'), '카드');
    expect(screen.getByText('2 / 500')).toBeInTheDocument();
  });

  it('500자를 넘으면 에러 메시지를 보여주고 생성 버튼이 비활성이다', () => {
    const onGenerate = vi.fn();
    render(<PromptInput onGenerate={onGenerate} isLoading={false} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'a'.repeat(501) } });

    expect(screen.getByRole('alert')).toHaveTextContent('프롬프트는 500자까지 입력할 수 있습니다.');
    expect(screen.getByRole('button', { name: '컴포넌트 생성' })).toBeDisabled();
  });

  it('500자를 넘은 상태에서 Ctrl+Enter로도 생성되지 않는다', () => {
    const onGenerate = vi.fn();
    render(<PromptInput onGenerate={onGenerate} isLoading={false} />);
    const textbox = screen.getByRole('textbox');
    fireEvent.change(textbox, { target: { value: 'a'.repeat(501) } });
    fireEvent.keyDown(textbox, { key: 'Enter', ctrlKey: true });

    expect(onGenerate).not.toHaveBeenCalled();
  });
});

describe('PromptInput 프롬프트 히스토리', () => {
  it('히스토리가 없으면 최근 프롬프트 영역을 보여주지 않는다', () => {
    render(<PromptInput onGenerate={vi.fn()} isLoading={false} history={[]} />);
    expect(screen.queryByRole('group', { name: '최근 프롬프트' })).not.toBeInTheDocument();
  });

  it('히스토리 항목을 보여주고 클릭하면 입력창에 채운다', async () => {
    const user = userEvent.setup();
    render(<PromptInput onGenerate={vi.fn()} isLoading={false} history={['로그인 폼', '프로필 카드']} />);
    const group = screen.getByRole('group', { name: '최근 프롬프트' });

    await user.click(within(group).getByRole('button', { name: '프로필 카드' }));
    expect(screen.getByRole('textbox')).toHaveValue('프로필 카드');
  });

  it('"기록 삭제"를 누르면 onClearHistory가 호출된다', async () => {
    const onClearHistory = vi.fn();
    const user = userEvent.setup();
    render(
      <PromptInput onGenerate={vi.fn()} isLoading={false} history={['a']} onClearHistory={onClearHistory} />,
    );
    await user.click(screen.getByRole('button', { name: '기록 삭제' }));
    expect(onClearHistory).toHaveBeenCalledTimes(1);
  });
});
