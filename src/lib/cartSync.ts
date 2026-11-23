/** Do not create a partial cart before its saved contents are known. */
export function canEditCart(state: { authLoading: boolean; cartLoading: boolean; cartError: boolean }): boolean {
  return !state.authLoading && !state.cartLoading && !state.cartError;
}

/** Restoring a session reads the cart; only explicit buyer actions write it. */
export function createCartSync<T>() {
  let request = 0;
  let revision = 0;
  let writes: Promise<unknown> = Promise.resolve();

  return {
    invalidate() { ++revision; ++request; },
    async restore(load: () => Promise<T>, commit: (value: T) => void, current: () => boolean, failed: () => void) {
      const ticket = ++request;
      const version = revision;
      const valid = () => ticket === request && version === revision && current();
      await writes;
      if (!valid()) return;
      try {
        const value = await load();
        if (valid()) commit(value);
      } catch {
        if (valid()) failed();
      }
    },
    write(save: () => Promise<unknown>, current: () => boolean) {
      const job = writes.then(() => current() ? save() : undefined);
      // A failed request must not block later deliberate changes.
      writes = job.catch(() => undefined);
      return job;
    },
  };
}
