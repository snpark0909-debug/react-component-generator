export const MAX_HISTORY = 20;

export function addToHistory(history: string[], prompt: string, max: number = MAX_HISTORY): string[] {
  const trimmed = prompt.trim();
  if (!trimmed) return history;
  return [trimmed, ...history.filter((item) => item !== trimmed)].slice(0, max);
}
