import { useState, useCallback, useEffect } from 'react';
import type { GeneratedComponent, Provider } from '../types';
import { loadStored, saveStored } from '../utils/storage';
import { serializeComponents, deserializeComponents } from '../utils/componentStorage';
import { STORAGE_KEYS } from '../utils/storageKeys';
import { createNdjsonParser } from '../utils/ndjson';

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'reset' }
  | { type: 'done'; code: string }
  | { type: 'error'; error: string };

interface UseComponentGeneratorReturn {
  components: GeneratedComponent[];
  isLoading: boolean;
  error: string | null;
  /** 생성 중인 코드(스트리밍 누적분). 생성 중이 아니면 빈 문자열. */
  streamingCode: string;
  /** 생성 중인 요청의 프롬프트. 생성 중이 아니면 null. */
  pendingPrompt: string | null;
  generate: (prompt: string, apiKey: string | undefined, provider: Provider) => Promise<void>;
  removeComponent: (id: string) => void;
  clearAll: () => void;
}

export function useComponentGenerator(): UseComponentGeneratorReturn {
  const [components, setComponents] = useState<GeneratedComponent[]>(() =>
    deserializeComponents(loadStored<unknown[]>(STORAGE_KEYS.components, [], isArray)),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streamingCode, setStreamingCode] = useState('');
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  useEffect(() => {
    saveStored(STORAGE_KEYS.components, serializeComponents(components));
  }, [components]);

  const generate = useCallback(async (prompt: string, apiKey: string | undefined, provider: Provider) => {
    setIsLoading(true);
    setError(null);
    setStreamingCode('');
    setPendingPrompt(prompt);

    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
      const res = await fetch('/api/generate/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, ...(apiKey && { apiKey }), provider }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to generate component');
      }
      if (!res.body) {
        throw new Error('응답 스트림을 읽을 수 없습니다.');
      }

      reader = res.body.getReader();
      const decoder = new TextDecoder();
      const parse = createNdjsonParser<StreamEvent>();
      let finalCode: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const event of parse(decoder.decode(value, { stream: true }))) {
          if (event.type === 'delta') {
            setStreamingCode((prev) => prev + event.text);
          } else if (event.type === 'reset') {
            setStreamingCode('');
          } else if (event.type === 'done') {
            finalCode = event.code;
          } else if (event.type === 'error') {
            throw new Error(event.error);
          }
        }
      }

      if (finalCode === null) {
        throw new Error('응답이 중간에 끊겼습니다. 다시 시도해주세요.');
      }

      const newComponent: GeneratedComponent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt,
        code: finalCode,
        createdAt: new Date(),
      };

      setComponents((prev) => [newComponent, ...prev]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      reader?.cancel().catch(() => {});
    } finally {
      setIsLoading(false);
      setStreamingCode('');
      setPendingPrompt(null);
    }
  }, []);

  const removeComponent = useCallback((id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setComponents([]);
  }, []);

  return {
    components,
    isLoading,
    error,
    streamingCode,
    pendingPrompt,
    generate,
    removeComponent,
    clearAll,
  };
}
