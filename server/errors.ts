// 외부 API 에러 메시지로 사용자 안내 문구와 HTTP 상태를 정한다.
// 상태 코드 문자열('503', '429')과, 스트리밍 중 내려오는 Anthropic 에러 타입을 모두 인식한다.
export function classifyError(message: string): { status: number; error: string } {
  if (message.includes('503') || message.includes('overloaded')) {
    return { status: 503, error: 'API 서버가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.' };
  }
  if (message.includes('429') || message.includes('rate_limit')) {
    return { status: 429, error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' };
  }
  return { status: 500, error: message };
}
