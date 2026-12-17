import { useCallback, useRef, useState } from 'react';

/**
 * Guards a submit handler against double clicks.
 *
 * React state (and TanStack's `isPending`) only changes after a re-render, so a
 * fast second click can reach the handler before the button is disabled. The
 * ref is set synchronously, so the second call returns at once.
 *
 * @example
 * const { run, isRunning } = useSubmitOnce();
 * const onSubmit = () => run(() => mutation.mutateAsync(values));
 */
export function useSubmitOnce() {
  const runningRef = useRef(false);
  const [isRunning, setIsRunning] = useState(false);

  const run = useCallback(
    async <T>(task: () => Promise<T>): Promise<T | undefined> => {
      if (runningRef.current) return undefined;
      runningRef.current = true;
      setIsRunning(true);
      try {
        return await task();
      } finally {
        runningRef.current = false;
        setIsRunning(false);
      }
    },
    [],
  );

  return { run, isRunning };
}
