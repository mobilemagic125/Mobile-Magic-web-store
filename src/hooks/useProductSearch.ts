import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The desk's product search.
 *
 * Two things made the box untrustworthy: a slow answer for an earlier query
 * could land after the answer for what the editor had just typed, and the list
 * would then show rows for a term nobody was searching any more; and pressing
 * Enter did nothing, so the list could still be the debounced one from a
 * keystroke ago. Both are fixed here: every search carries a sequence number
 * and only the newest one may write the list, and `runNow` fires the current
 * term immediately.
 */
export interface ProductSearch<T> {
  term: string;
  setTerm: (value: string) => void;
  rows: T[];
  loading: boolean;
  error: string;
  runNow: () => void;
  refresh: (nextTerm?: string) => void;
  patchRows: (update: (rows: T[]) => T[]) => void;
}

export function useProductSearch<T>(
  search: (term: string) => Promise<T[]>,
  options: { delayMs?: number; formatError?: (error: unknown) => string } = {},
): ProductSearch<T> {
  const { delayMs = 250, formatError = (error) => String(error) } = options;
  const [term, setTerm] = useState("");
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const latestRequest = useRef(0);

  const run = useCallback(
    async (searchTerm: string) => {
      const request = ++latestRequest.current;
      setLoading(true);
      setError("");
      try {
        const result = await search(searchTerm);
        if (request !== latestRequest.current) return;
        setRows(result);
      } catch (failure) {
        if (request !== latestRequest.current) return;
        setError(formatError(failure));
        setRows([]);
      } finally {
        if (request === latestRequest.current) setLoading(false);
      }
    },
    [search, formatError],
  );

  useEffect(() => {
    const timer = setTimeout(() => void run(term), delayMs);
    return () => clearTimeout(timer);
  }, [term, run, delayMs]);

  const runNow = useCallback(() => {
    void run(term);
  }, [run, term]);

  /**
   * Reloads the list now, for the term in the box or for the one you pass.
   * Nothing here throws: a failed refresh lands in `error`, where the panel
   * shows it as a list problem rather than a problem with what was just saved.
   */
  const refresh = useCallback(
    (nextTerm?: string) => {
      if (nextTerm !== undefined) setTerm(nextTerm);
      void run(nextTerm ?? term);
    },
    [run, term],
  );

  const patchRows = useCallback((update: (current: T[]) => T[]) => {
    setRows((current) => update(current));
  }, []);

  return { term, setTerm, rows, loading, error, runNow, refresh, patchRows };
}
