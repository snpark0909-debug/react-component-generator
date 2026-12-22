import { stripCodeFences, ensureRenderCall } from './generator';
import { withModelFallback } from './fallback';
import { classifyError } from './errors';
import {
  TRUNCATED_MESSAGE,
  consumeSseStream,
  encodeEvent,
  extractAnthropicDelta,
  extractGoogleDelta,
} from './stream';

// 우선순위 순서. 앞 모델이 실패하면 다음 모델로 폴백한다.
const GOOGLE_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash'];

const SYSTEM_PROMPT = `You are a React component generator. Generate a single React component based on the user's description.

Rules:
- Use inline styles only (no CSS imports, no CSS modules)
- Do NOT use import statements — React is already available in scope as a global
- Define the component as a function, then call render(<ComponentName />) at the end
- Make the component visually appealing with proper styling
- Use React hooks if needed (e.g., React.useState, React.useEffect)
- The component must be completely self-contained
- Respond with ONLY the code block — no explanations, no markdown fences
- Use descriptive variable names and clean formatting
- For colors, prefer modern palettes (gradients, shadows, etc.)
- Ensure the component is interactive where appropriate (hover states, click handlers, etc.)
- Do NOT use TypeScript syntax — no type annotations, no interfaces, no generics, no "as" casts. Write plain JavaScript only.

Example output format:
const GradientButton = () => {
  const [hovered, setHovered] = React.useState(false);

  return (
    <button
      style={{
        background: hovered
          ? 'linear-gradient(135deg, #667eea, #764ba2)'
          : 'linear-gradient(135deg, #764ba2, #667eea)',
        color: 'white',
        border: 'none',
        padding: '12px 24px',
        borderRadius: '8px',
        fontSize: '16px',
        cursor: 'pointer',
        transition: 'all 0.3s ease',
        transform: hovered ? 'scale(1.05)' : 'scale(1)',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      Click me
    </button>
  );
};

render(<GradientButton />);`;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

type Provider = 'anthropic' | 'google';

const ENV_KEYS: Record<Provider, string | undefined> = {
  anthropic: process.env.ANTHROPIC_API_KEY,
  google: process.env.GOOGLE_API_KEY,
};

function resolveApiKey(provider: Provider, clientKey?: string): string | null {
  return clientKey || ENV_KEYS[provider] || null;
}

async function callAnthropic(prompt: string, apiKey: string): Promise<string> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Claude API error: ${response.status}`);
  }

  const data = (await response.json()) as {
    content: Array<{ type: string; text?: string }>;
  };

  return data.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');
}

async function callGoogleModel(prompt: string, apiKey: string, model: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 8192 },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = (await response.json()) as {
    candidates: Array<{
      content: { parts: Array<{ text?: string }> };
      finishReason?: string;
    }>;
  };

  const candidate = data.candidates?.[0];
  if (candidate?.finishReason === 'MAX_TOKENS') {
    throw new Error(TRUNCATED_MESSAGE);
  }

  return (
    candidate?.content?.parts
      ?.map((part) => part.text)
      ?.join('') ?? ''
  );
}

async function callGoogle(prompt: string, apiKey: string): Promise<string> {
  return withModelFallback(GOOGLE_MODELS, (model) => callGoogleModel(prompt, apiKey, model));
}

// ───── 스트리밍 ─────

type StreamEmitter = (event: { type: 'delta'; text: string } | { type: 'reset' }) => void;

async function streamAnthropic(
  prompt: string,
  apiKey: string,
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<string> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      stream: true,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Claude API error: ${response.status}`);
  }
  if (!response.body) throw new Error('응답 스트림을 읽을 수 없습니다.');
  return consumeSseStream(response.body, extractAnthropicDelta, onText);
}

async function streamGoogleModel(
  prompt: string,
  apiKey: string,
  model: string,
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

  const response = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 8192 },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }
  if (!response.body) throw new Error('응답 스트림을 읽을 수 없습니다.');
  return consumeSseStream(response.body, extractGoogleDelta, onText);
}

async function streamGoogle(
  prompt: string,
  apiKey: string,
  emit: StreamEmitter,
  signal: AbortSignal,
): Promise<string> {
  let emitted = false;
  return withModelFallback(GOOGLE_MODELS, async (model) => {
    // 이전 모델이 일부 출력한 뒤 실패해 다음 모델로 폴백하면, 클라이언트가 누적한 코드를 비우게 한다.
    if (emitted) {
      emit({ type: 'reset' });
      emitted = false;
    }
    return streamGoogleModel(
      prompt,
      apiKey,
      model,
      (text) => {
        emitted = true;
        emit({ type: 'delta', text });
      },
      signal,
    );
  });
}

/** 요청 본문을 검증해 { prompt, apiKey, provider }를 반환하거나, 400 응답을 반환한다. */
async function parseGenerateRequest(
  req: Request,
): Promise<{ prompt: string; apiKey: string; provider: Provider } | Response> {
  const { prompt, apiKey, provider = 'anthropic' } = (await req.json()) as {
    prompt: string;
    apiKey?: string;
    provider?: Provider;
  };

  const resolvedKey = resolveApiKey(provider, apiKey);

  if (!resolvedKey) {
    return Response.json(
      { error: `API key is required. Set ${provider === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'GOOGLE_API_KEY'} in .env or enter it manually.` },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (!prompt) {
    return Response.json(
      { error: 'Prompt is required' },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  return { prompt, apiKey: resolvedKey, provider };
}

const server = Bun.serve({
  port: 3002,
  async fetch(req) {
    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const url = new URL(req.url);

    if (req.method === 'GET' && url.pathname === '/api/config') {
      return Response.json(
        {
          envKeys: {
            anthropic: !!ENV_KEYS.anthropic,
            google: !!ENV_KEYS.google,
          },
        },
        { headers: CORS_HEADERS }
      );
    }

    if (req.method === 'POST' && url.pathname === '/api/generate') {
      try {
        const parsed = await parseGenerateRequest(req);
        if (parsed instanceof Response) return parsed;
        const { prompt, apiKey, provider } = parsed;

        const text =
          provider === 'google'
            ? await callGoogle(prompt, apiKey)
            : await callAnthropic(prompt, apiKey);

        const code = ensureRenderCall(stripCodeFences(text));

        return Response.json({ code }, { headers: CORS_HEADERS });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        const { status, error } = classifyError(message);
        return Response.json({ error }, { status, headers: CORS_HEADERS });
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/generate/stream') {
      let parsed: Awaited<ReturnType<typeof parseGenerateRequest>>;
      try {
        parsed = await parseGenerateRequest(req);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        const { status, error } = classifyError(message);
        return Response.json({ error }, { status, headers: CORS_HEADERS });
      }
      if (parsed instanceof Response) return parsed;
      const { prompt, apiKey, provider } = parsed;

      // NDJSON 이벤트: delta(코드 조각) / reset(폴백으로 재시작) / done(후처리 완료된 최종 코드) / error
      const encoder = new TextEncoder();
      // 클라이언트가 끊으면(탭 닫기·새로고침) upstream 호출도 중단해 토큰 낭비와 폴백 재시도를 막는다.
      const abort = new AbortController();
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const send = (event: unknown) => {
            if (abort.signal.aborted) return;
            controller.enqueue(encoder.encode(encodeEvent(event)));
          };
          try {
            const text =
              provider === 'google'
                ? await streamGoogle(prompt, apiKey, send, abort.signal)
                : await streamAnthropic(prompt, apiKey, (t) => send({ type: 'delta', text: t }), abort.signal);

            // 이중 방어: 프롬프트의 render() 요구와 별개로 최종 코드를 후처리로 보정한다.
            send({ type: 'done', code: ensureRenderCall(stripCodeFences(text)) });
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown error';
            send({ type: 'error', error: classifyError(message).error });
          } finally {
            if (!abort.signal.aborted) controller.close();
          }
        },
        cancel() {
          abort.abort();
        },
      });

      return new Response(stream, {
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/x-ndjson; charset=utf-8',
          'Cache-Control': 'no-cache',
        },
      });
    }

    return Response.json(
      { error: 'Not found' },
      { status: 404, headers: CORS_HEADERS }
    );
  },
});

console.log(`API server running at http://localhost:${server.port}`);
