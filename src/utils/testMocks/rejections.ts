import { act } from '@testing-library/react';

/**
 * Vitest's worker runs Node with unhandled rejections treated as uncaught exceptions, so a
 * rejection with no `.catch` surfaces through `uncaughtExceptionMonitor`, not the
 * `unhandledRejection` event — and only after a real delay, not just a drained microtask queue.
 * 500ms covers what was measured (~250ms) with margin for slower CI machines.
 */
export async function rejectionsDuring(run: () => void | Promise<void>): Promise<unknown[]> {
  const rejections: unknown[] = [];
  const onUncaughtException = (reason: unknown) => rejections.push(reason);
  process.on('uncaughtExceptionMonitor', onUncaughtException);
  try {
    await act(async () => {
      await run();
      await new Promise((resolve) => { setTimeout(resolve, 500); });
    });
  } finally {
    process.off('uncaughtExceptionMonitor', onUncaughtException);
  }
  return rejections;
}
