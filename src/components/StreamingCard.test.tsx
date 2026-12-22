import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StreamingCard } from './StreamingCard';

describe('StreamingCard', () => {
  it('요청한 프롬프트를 보여준다', () => {
    render(<StreamingCard prompt="로그인 폼" code="" />);
    expect(screen.getByText('로그인 폼')).toBeInTheDocument();
  });

  it('코드 탭이 활성화되어 있고 미리보기 탭은 비활성화되어 있다', () => {
    render(<StreamingCard prompt="로그인 폼" code="" />);
    expect(screen.getByRole('button', { name: '코드' })).toHaveClass('tab--active');
    expect(screen.getByRole('button', { name: '미리보기' })).toBeDisabled();
  });

  it('스트리밍 중인 코드를 그대로 보여준다', () => {
    render(<StreamingCard prompt="로그인 폼" code="const LoginForm = () => {" />);
    expect(screen.getByText('const LoginForm = () => {')).toBeInTheDocument();
  });

  it('코드가 아직 없으면 대기 문구를 보여준다', () => {
    render(<StreamingCard prompt="로그인 폼" code="" />);
    expect(screen.getByText('응답을 기다리는 중...')).toBeInTheDocument();
  });

  it('응답에 섞인 마크다운 코드펜스는 걷어내고 보여준다', () => {
    render(<StreamingCard prompt="로그인 폼" code={'```jsx\nconst A = 1;'} />);
    expect(screen.getByText('const A = 1;')).toBeInTheDocument();
  });
});
