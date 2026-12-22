/**
 * Runs a job in one tab at a time (EV-73, EV-15): two tabs of Ambrea on the same account take
 * turns instead of saving over each other or sending each photo twice.
 *
 * A tab never waits for ever: after `patience`, and unless the other one is still getting on with
 * it (`busy`), it goes on by itself, as before this lock (the
 * save stays right with several tabs, A-B10-02; only the work is done twice). Signing out stops
 * the wait at once: the job is then not run and null comes back.
 */
export async function inOneTab<T>(
  name: string,
  job: () => Promise<T>,
  {
    patience,
    signal,
    busy = () => false,
  }: { patience: number; signal: AbortSignal; busy?: () => boolean },
): Promise<T | null> {
  if (signal.aborted) return null;
  // Not there in old browsers and outside https
  const locks = (navigator as { locks?: LockManager }).locks;
  if (!locks) return job();
  const waiting = new AbortController();
  const stop = () => waiting.abort();
  signal.addEventListener('abort', stop);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wait = () => {
    timer = setTimeout(() => (busy() ? wait() : stop()), patience);
  };
  wait();
  let started = false;
  try {
    return await locks.request(name, { signal: waiting.signal }, () => {
      started = true;
      clearTimeout(timer);
      return job();
    });
  } catch (error) {
    if (started) throw error;
    return signal.aborted ? null : job();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
