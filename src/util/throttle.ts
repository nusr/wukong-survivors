/**
 * Invoke `fn` at most once per `wait` ms. Calls made during the wait window
 * are collapsed into a single trailing call with the latest arguments.
 */
export function throttle<Args extends unknown[]>(
  fn: (...args: Args) => void,
  wait: number,
): (...args: Args) => void {
  let lastCall = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingArgs: Args | undefined;

  const invoke = (args: Args) => {
    lastCall = Date.now();
    fn(...args);
  };

  return (...args: Args) => {
    const remaining = wait - (Date.now() - lastCall);
    if (remaining <= 0) {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
      invoke(args);
      return;
    }

    pendingArgs = args;
    timer ??= setTimeout(() => {
      timer = undefined;
      if (pendingArgs) {
        const latest = pendingArgs;
        pendingArgs = undefined;
        invoke(latest);
      }
    }, remaining);
  };
}
