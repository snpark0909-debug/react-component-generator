---
name: create-pr
description: |
  현재 브랜치의 변경사항을 분석해 PR 제목과 본문(한국어/영어 템플릿)을 작성하고 GitHub Pull Request를 생성한다.
  "PR 만들어줘", "PR 올려줘", "풀리퀘스트 생성", "pull request 생성", "create pr", "open a PR", "/create-pr" 같은 요청에 활성화한다.
  커밋 직후 "이제 PR 올려줘"처럼 암시적으로 요청하는 경우에도 사용한다. 커밋 생성(commit 스킬)이나 PR 병합은 하지 않는다.
context: fork
argument-hint: "[--lang kr|en] [--base <브랜치>] [--draft]"
---

# create-pr

현재 브랜치와 base 브랜치의 차이를 분석해 PR을 생성한다.
이 스킬은 서브에이전트(fork)에서 실행되므로, 사용자에게 되묻지 않고 끝까지 진행할 수 있게 설계했다. 대신 판단이 필요한 지점마다 안전한 기본값을 정해 두었다.

## 인자

| 인자 | 기본값 | 설명 |
|------|--------|------|
| `--lang kr\|en` | 자동 판단 | PR 본문 언어. 아래 "언어 결정" 참고 |
| `--base <브랜치>` | 저장소 기본 브랜치 | PR을 병합할 대상 브랜치 |
| `--draft` | 꺼짐 | 초안(Draft) PR로 생성 |

## 절차

### 1. 사전 점검

```bash
git rev-parse --abbrev-ref HEAD
gh repo view --json defaultBranchRef,url -q '.defaultBranchRef.name'
git status --short
gh pr list --head "$(git rev-parse --abbrev-ref HEAD)" --state open --json url
```

- 현재 브랜치가 기본 브랜치(`main`/`master`)이면 중단하고, 작업 브랜치를 만들어야 한다고 보고한다. 기본 브랜치에서 자기 자신으로 PR을 만들 수 없고, 임의로 브랜치를 만들면 사용자가 의도하지 않은 이름이 남는다.
- 이미 열린 PR이 있으면 새로 만들지 않고 그 URL을 보고한다.
- 커밋되지 않은 변경이 있으면 PR에 포함되지 않는다는 점을 최종 보고에 적는다. 커밋은 대신 만들지 않는다.
- `gh auth status`가 실패하면 로그인이 필요하다고 보고하고 종료한다.

### 2. 변경사항 분석

```bash
git fetch origin <base>
git log --oneline origin/<base>..HEAD
git diff --stat origin/<base>...HEAD
git diff origin/<base>...HEAD
```

- 커밋이 하나도 없으면 PR을 만들 변경이 없다고 보고하고 종료한다.
- 커밋 메시지만 믿지 않고 diff를 읽어 "무엇이, 왜" 바뀌었는지 파악한다. 리뷰어가 diff에서 읽을 수 없는 맥락(의도, 설계 결정, 영향 범위)이 본문의 가치다.
- 변경 유형은 커밋 type(`feat`/`fix`/`refactor`/`chore`)을 참고해 템플릿의 유형 체크박스에 매핑한다.
- 테스트 파일이 변경에 포함됐는지, 프로젝트의 테스트/린트/빌드 명령(`AGENTS.md`의 Operational Commands 참고)이 있으면 실제로 실행해 결과를 "테스트" 항목에 적는다. 실행하지 않은 것은 통과했다고 쓰지 않는다.

### 3. 언어 결정

1. `--lang` 인자가 있으면 그대로 따른다.
2. 없으면 최근 커밋 메시지(`git log -10`)가 주로 한글이면 `kr`, 아니면 `en`.
3. 판단이 불가능하면 `kr`.

### 4. 제목과 본문 작성

- 템플릿은 `references/pr-template.md`에서 결정한 언어의 것을 읽어 사용한다. 템플릿 전체 구조를 유지하고, 해당 없는 항목은 지우지 말고 "해당 없음"(kr) / "N/A"(en)으로 둔다. 구조가 일정해야 리뷰어가 항목 위치를 학습한다.
- 제목은 70자 이내. 커밋이 하나면 그 커밋 제목을, 여럿이면 전체를 대표하는 `type: 요약` 형식으로 쓴다.
- 요약과 변경사항은 diff의 사실만 쓴다. 확인하지 못한 효과(성능 향상 등)는 쓰지 않는다.
- 본문 끝에는 항상 아래 줄을 붙인다.

```
🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

### 5. 푸시와 PR 생성

```bash
git push -u origin HEAD          # 원격에 브랜치가 없거나 뒤처진 경우에만
gh pr create --base <base> --title "<제목>" --body-file <본문 파일> [--draft]
```

- 본문은 임시 파일에 써서 `--body-file`로 전달한다. 줄바꿈, 백틱, `$`가 셸에서 깨지는 것을 막기 위해서다.
- 푸시는 현재 작업 브랜치만 한다. `--force`는 사용하지 않는다. 푸시가 거부되면(원격이 앞서 있음) 강제로 덮지 말고 상황을 보고하고 종료한다.
- 비밀 정보가 포함된 파일(`.env` 등)이 커밋에 들어 있으면 푸시 전에 중단하고 경고한다.

### 6. 결과 보고

- 생성된 PR URL, 제목, base 브랜치, 사용한 언어, Draft 여부를 보고한다.
- 커밋되지 않은 변경, 실행하지 못한 테스트 등 리뷰어가 알아야 할 제한 사항이 있으면 함께 적는다.
- 병합은 하지 않는다.
