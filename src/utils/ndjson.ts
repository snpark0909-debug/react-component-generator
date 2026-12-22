/** NDJSON 청크를 받아 완결된 줄을 JSON으로 파싱한다. 청크 경계에서 잘린 줄은 다음 호출로 이월한다. */
export function createNdjsonParser<T = unknown>(): (chunk: string) => T[] {
  let buffer = '';
  return (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    return lines.filter((line) => line.trim()).map((line) => JSON.parse(line) as T);
  };
}
