import type { GeneratedComponent } from '../types';

export interface StoredComponent {
  id: string;
  prompt: string;
  code: string;
  createdAt: string;
}

export function serializeComponents(components: GeneratedComponent[]): StoredComponent[] {
  return components.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }));
}

export function deserializeComponents(raw: unknown): GeneratedComponent[] {
  if (!Array.isArray(raw)) return [];
  const result: GeneratedComponent[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const { id, prompt, code, createdAt } = item as Record<string, unknown>;
    if (typeof id !== 'string' || typeof prompt !== 'string' || typeof code !== 'string') continue;
    if (typeof createdAt !== 'string') continue;
    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime())) continue;
    result.push({ id, prompt, code, createdAt: date });
  }
  return result;
}
