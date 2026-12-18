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

  // The search and the formatter live in refs so `run` never changes identity.
  // A caller that passes an inline `formatError` used to make `run` new on every
  // render; the effect below depends on `run`, so every render re-armed the
  // timer, and every answer re-rendered: the desk searched itself in a loop,
  // about twice a second, for as long as the panel was open.
  const searchRef = useRef(search);
  const formatErrorRef = useRef(formatError);
  const termRef = useRef(term);
  searchRef.current = search;
  formatErrorRef.current = formatError;
  termRef.current = term;

  const run = useCallback(async (searchTerm: string) => {
    const request = ++latestRequest.current;
    setLoading(true);
    setError("");
    try {
      const result = await searchRef.current(searchTerm);
      if (request !== latestRequest.current) return;
      setRows(result);
    } catch (failure) {
      if (request !== latestRequest.current) return;
      setError(formatErrorRef.current(failure));
      setRows([]);
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void run(term), delayMs);
    return () => clearTimeout(timer);
  }, [term, run, delayMs]);

  const runNow = useCallback(() => {
    void run(termRef.current);
  }, [run]);

  /**
   * Reloads the list now, for the term in the box or for the one you pass.
   * Nothing here throws: a failed refresh lands in `error`, where the panel
   * shows it as a list problem rather than a problem with what was just saved.
   */
  const refresh = useCallback(
    (nextTerm?: string) => {
      if (nextTerm !== undefined) setTerm(nextTerm);
      void run(nextTerm ?? termRef.current);
    },
    [run],
  );

  const patchRows = useCallback((update: (current: T[]) => T[]) => {
    setRows((current) => update(current));
  }, []);

  return { term, setTerm, rows, loading, error, runNow, refresh, patchRows };
}
