/** 스트리밍 중 표시용: 응답에 섞인 마크다운 코드펜스(```)를 제거한다. (서버 후처리와 같은 규칙) */
export function stripCodeFences(text: string): string {
  return text
    .replace(/^```(?:jsx|tsx|javascript|typescript)?\n?/gm, '')
    .replace(/```$/gm, '')
    .trim();
}
