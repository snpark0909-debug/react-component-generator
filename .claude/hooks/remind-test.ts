// PostToolUse 훅: src/ 아래 코드 파일을 수정·생성했는데 같은 이름의 *.test.* 가 없으면 경고 1줄을 stderr로 낸다.
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

const CODE_EXT = /\.(ts|tsx|js|jsx)$/

export function checkMissingTest(relPath: string, siblings: string[]): string | null {
  const path = relPath.replaceAll('\\', '/')
  if (!path.startsWith('src/')) return null
  if (path.startsWith('src/test/')) return null
  const name = path.slice(path.lastIndexOf('/') + 1)
  if (!CODE_EXT.test(name)) return null
  if (name.endsWith('.d.ts') || /\.test\.[^.]+$/.test(name)) return null

  const base = name.replace(CODE_EXT, '')
  const hasTest = siblings.some((s) => s.startsWith(`${base}.test.`))
  if (hasTest) return null
  return `⚠ ${path}: 같은 이름의 ${base}.test.* 파일이 없습니다. 테스트를 추가하세요.`
}

if (import.meta.main) {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  const filePath: string | undefined = input.tool_input?.file_path
  if (filePath) {
    const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd()
    const abs = resolve(input.cwd ?? root, filePath)
    let siblings: string[] = []
    try {
      siblings = readdirSync(dirname(abs))
    } catch {
      // 디렉터리를 읽지 못하면 경고하지 않는다.
      process.exit(0)
    }
    const warning = checkMissingTest(relative(root, abs), siblings)
    if (warning) {
      console.error(warning)
      // exit 2: 도구는 이미 실행된 뒤라 되돌리지 않고, stderr 경고만 Claude에게 전달한다.
      process.exit(2)
    }
  }
}
