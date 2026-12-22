import { useState, useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { loadStored, saveStored } from '../utils/storage';

export function usePersistentState<T>(
  key: string,
  initial: T,
  isValid: (value: unknown) => value is T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => loadStored(key, initial, isValid));

  useEffect(() => {
    saveStored(key, value);
  }, [key, value]);

  return [value, setValue];
}
