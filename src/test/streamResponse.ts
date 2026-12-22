/** 테스트용: 이벤트 목록을 NDJSON 스트림 응답으로 만든다. */
export function ndjsonResponse(events: object[]) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const event of events) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      controller.close();
    },
  });
  return { ok: true, body };
}
