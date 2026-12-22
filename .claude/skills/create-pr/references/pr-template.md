# PR Templates

`create-pr` 스킬이 PR 본문을 작성할 때 사용하는 템플릿이다. 언어에 맞는 섹션 하나만 사용한다.
`<...>` 부분만 실제 내용으로 바꾸고, 나머지 구조와 헤딩은 그대로 유지한다.

- [Korean (kr)](#korean-kr)
- [English (en)](#english-en)

---

## Korean (kr)

```markdown
## 요약

<이 PR이 무엇을 왜 바꾸는지 1~3문장>

## 변경 유형

- [ ] feat: 새 기능
- [ ] fix: 버그 수정
- [ ] refactor: 동작 변화 없는 구조 개선
- [ ] chore: 빌드, 설정, 문서 등
- [ ] 기타: <설명>

## 변경사항

- <주요 변경 1>
- <주요 변경 2>
- <주요 변경 3>

## 변경 배경 / 설계 결정

<왜 이 방식을 택했는지, 고려한 대안, 알아야 할 맥락. 없으면 "해당 없음">

## 테스트

- [ ] 단위 테스트 추가/수정: <내용 또는 "해당 없음">
- [ ] `<테스트 명령>` 통과
- [ ] `<린트/빌드 명령>` 통과
- 수동 확인: <확인한 시나리오 또는 "해당 없음">

## 스크린샷 / 참고 자료

<UI 변경이면 전/후 이미지. 없으면 "해당 없음">

## 리뷰 포인트

<리뷰어가 특히 봐주었으면 하는 부분, 알려진 한계, 후속 작업. 없으면 "해당 없음">

## 관련 이슈

<Closes #123 형식. 없으면 "해당 없음">

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

---

## English (en)

```markdown
## Summary

<1-3 sentences on what this PR changes and why>

## Type of Change

- [ ] feat: new feature
- [ ] fix: bug fix
- [ ] refactor: restructuring without behavior change
- [ ] chore: build, config, docs, etc.
- [ ] other: <description>

## Changes

- <Key change 1>
- <Key change 2>
- <Key change 3>

## Background / Design Decisions

<Why this approach, alternatives considered, context reviewers should know. "N/A" if none>

## Testing

- [ ] Unit tests added/updated: <details or "N/A">
- [ ] `<test command>` passes
- [ ] `<lint/build command>` passes
- Manual verification: <scenarios checked or "N/A">

## Screenshots / References

<Before/after images for UI changes. "N/A" if none>

## Review Notes

<What to focus on, known limitations, follow-up work. "N/A" if none>

## Related Issues

<Use "Closes #123" format. "N/A" if none>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
