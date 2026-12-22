export const MAX_PROMPT_LENGTH = 500;

export interface PromptValidation {
  valid: boolean;
  length: number;
  error?: string;
}

export function validatePrompt(prompt: string, max: number = MAX_PROMPT_LENGTH): PromptValidation {
  const length = prompt.length;
  if (length > max) {
    return { valid: false, length, error: `프롬프트는 ${max}자까지 입력할 수 있습니다.` };
  }
  return { valid: true, length };
}
