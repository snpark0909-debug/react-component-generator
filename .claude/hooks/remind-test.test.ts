// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { checkMissingTest } from './remind-test'

describe('checkMissingTest', () => {
  it('src 아래 파일에 같은 이름의 테스트가 없으면 경고 한 줄을 반환한다', () => {
    const warning = checkMissingTest('src/components/Foo.tsx', ['Foo.tsx', 'Bar.tsx'])
    expect(warning).toContain('src/components/Foo.tsx')
    expect(warning).toContain('Foo.test.*')
    expect(warning).not.toContain('\n')
  })

  it('같은 이름의 .test.tsx가 있으면 경고하지 않는다', () => {
    expect(checkMissingTest('src/components/Foo.tsx', ['Foo.tsx', 'Foo.test.tsx'])).toBeNull()
  })

  it('확장자가 달라도 같은 이름의 .test.ts가 있으면 경고하지 않는다', () => {
    expect(checkMissingTest('src/hooks/useFoo.ts', ['useFoo.ts', 'useFoo.test.ts'])).toBeNull()
  })

  it('테스트 파일 자체는 경고하지 않는다', () => {
    expect(checkMissingTest('src/components/Foo.test.tsx', ['Foo.test.tsx'])).toBeNull()
  })

  it('src 밖의 파일은 경고하지 않는다', () => {
    expect(checkMissingTest('server/index.ts', ['index.ts'])).toBeNull()
  })

  it('코드가 아닌 파일(css 등)은 경고하지 않는다', () => {
    expect(checkMissingTest('src/App.css', ['App.css'])).toBeNull()
  })

  it('src/test 아래 테스트 설정 파일은 경고하지 않는다', () => {
    expect(checkMissingTest('src/test/setup.ts', ['setup.ts'])).toBeNull()
  })

  it('타입 선언 파일(.d.ts)은 경고하지 않는다', () => {
    expect(checkMissingTest('src/vite-env.d.ts', ['vite-env.d.ts'])).toBeNull()
  })

  it('윈도우 경로 구분자(\\)도 처리한다', () => {
    expect(checkMissingTest('src\\components\\Foo.tsx', ['Foo.tsx'])).toContain('Foo.test.*')
  })
})
