import { describe, it, expect } from 'vitest';
import { serializeComponents, deserializeComponents } from './componentStorage';
import type { GeneratedComponent } from '../types';

const sample: GeneratedComponent = {
  id: '1',
  prompt: '카드',
  code: 'render(<div />)',
  createdAt: new Date('2026-01-02T03:04:05.000Z'),
};

describe('componentStorage', () => {
  it('createdAt을 ISO 문자열로 직렬화한다', () => {
    expect(serializeComponents([sample])[0].createdAt).toBe('2026-01-02T03:04:05.000Z');
  });

  it('직렬화한 데이터를 역직렬화하면 원래 컴포넌트(Date 포함)로 복원된다', () => {
    const restored = deserializeComponents(JSON.parse(JSON.stringify(serializeComponents([sample]))));
    expect(restored).toEqual([sample]);
    expect(restored[0].createdAt).toBeInstanceOf(Date);
  });

  it('배열이 아니면 빈 배열을 반환한다', () => {
    expect(deserializeComponents({ not: 'array' })).toEqual([]);
    expect(deserializeComponents(null)).toEqual([]);
  });

  it('필드가 잘못된 항목은 건너뛰고 유효한 항목만 복원한다', () => {
    const raw = [
      { id: '1', prompt: 'ok', code: 'c', createdAt: '2026-01-02T03:04:05.000Z' },
      { id: 2, prompt: 'bad id', code: 'c', createdAt: '2026-01-02T03:04:05.000Z' },
      { id: '3', prompt: 'bad date', code: 'c', createdAt: 'not-a-date' },
      'garbage',
    ];
    const restored = deserializeComponents(raw);
    expect(restored.map((c) => c.id)).toEqual(['1']);
  });
});
