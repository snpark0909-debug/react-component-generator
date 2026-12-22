// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { decide, isGitCommit } from './protect-commit'

describe('isGitCommit', () => {
  it('단순 git commit 명령을 감지한다', () => {
    expect(isGitCommit('git commit -m "feat: x"')).toBe(true)
  })

  it('git add && git commit 같은 복합 명령 안의 커밋을 감지한다', () => {
    expect(isGitCommit('git add . && git commit -m "x"')).toBe(true)
  })

  it('git -C <경로> commit 처럼 옵션이 끼어도 감지한다', () => {
    expect(isGitCommit('git -C ../repo commit -m "x"')).toBe(true)
  })

  it('커밋이 아닌 git 명령은 무시한다', () => {
    expect(isGitCommit('git status')).toBe(false)
    expect(isGitCommit('git log --oneline')).toBe(false)
  })

  it('commit 문자열이 인자로만 들어간 명령은 무시한다', () => {
    expect(isGitCommit('echo "git commit"')).toBe(false)
    expect(isGitCommit('git log --grep commit')).toBe(false)
  })
})

describe('decide', () => {
  it('커밋이 아니면 테스트를 실행하지 않고 허용한다', () => {
    const run = () => {
      throw new Error('실행되면 안 됨')
    }
    expect(decide('git status', run)).toEqual({ block: false })
  })

  it('커밋이고 테스트가 통과하면 허용한다', () => {
    expect(decide('git commit -m "x"', () => ({ ok: true, output: '' }))).toEqual({
      block: false,
    })
  })

  it('커밋이고 테스트가 실패하면 차단하고 사유에 출력을 담는다', () => {
    const result = decide('git commit -m "x"', () => ({ ok: false, output: 'FAIL foo' }))
    expect(result.block).toBe(true)
    expect(result.reason).toContain('FAIL foo')
  })
})
