// PreToolUse 훅: git commit 직전에 전체 테스트를 실행하고, 하나라도 실패하면 명령을 차단한다.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

export type TestResult = { ok: boolean; output: string }
export type Decision = { block: boolean; reason?: string }

const SEPARATOR = /&&|\|\||[;|\n]/
// 값을 별도 인자로 받는 git 전역 옵션
const OPTIONS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace'])

export function isGitCommit(command: string): boolean {
  return command.split(SEPARATOR).some((segment) => {
    const tokens = segment.trim().split(/\s+/)
    if (tokens[0] !== 'git') return false
    for (let i = 1; i < tokens.length; i++) {
      const token = tokens[i]
      if (OPTIONS_WITH_VALUE.has(token)) {
        i++
        continue
      }
      if (token.startsWith('-')) continue
      return token === 'commit'
    }
    return false
  })
}

export function decide(command: string, runTests: () => TestResult): Decision {
  if (!isGitCommit(command)) return { block: false }
  const result = runTests()
  if (result.ok) return { block: false }
  return {
    block: true,
    reason: `테스트가 실패하여 커밋을 차단했습니다. 테스트를 모두 통과시킨 뒤 다시 커밋하세요.\n\n${result.output}`,
  }
}

function runAllTests(cwd: string): TestResult {
  const proc = spawnSync(process.execPath, ['run', 'test'], { cwd, encoding: 'utf8' })
  const output = `${proc.stdout ?? ''}${proc.stderr ?? ''}`.slice(-4000)
  // 실행 자체가 실패한 경우(bun 없음 등)도 차단한다 (fail closed).
  if (proc.error) return { ok: false, output: `${proc.error.message}\n${output}` }
  return { ok: proc.status === 0, output }
}

if (import.meta.main) {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  const command: string = input.tool_input?.command ?? ''
  const decision = decide(command, () => runAllTests(input.cwd ?? process.cwd()))
  if (decision.block) {
    console.error(decision.reason)
    process.exit(2)
  }
}
