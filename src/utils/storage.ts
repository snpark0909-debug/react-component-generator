// localStorage 접근을 감싸 예외(차단, 용량 초과, 깨진 JSON)가 앱을 멈추지 않게 한다.

export function loadStored<T>(key: string, fallback: T, isValid: (value: unknown) => value is T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 공간 부족, 사생활 보호 모드 등: 저장은 포기하고 앱은 계속 동작한다.
  }
}
