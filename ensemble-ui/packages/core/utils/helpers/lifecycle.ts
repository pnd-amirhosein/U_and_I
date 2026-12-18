/** Owns resources for a single, reusable lifetime (e.g. an open popup or drag).
 * Use the signal for DOM listeners and to ignore obsolete asynchronous work.
 */
export class CleanupScope {
    private controller?: AbortController;
    private cleanups: (() => void)[] = [];

    get signal(): AbortSignal {
        return (this.controller ??= new AbortController()).signal;
    }

    /** Start a fresh lifetime, disposing the previous one first. */
    reset(): AbortSignal {
        this.clear();
        return this.signal;
    }

    /** Register an external disposer, or dispose immediately if its lifetime ended. */
    add(cleanup: () => void, signal: AbortSignal = this.signal): void {
        if (signal.aborted) {
            cleanup();
            return;
        }
        this.cleanups.push(cleanup);
    }

    /** Idempotent; all resources are attempted even when one disposer fails. */
    clear(): void {
        const controller = this.controller;
        const cleanups = this.cleanups;
        this.controller = undefined;
        this.cleanups = [];
        controller?.abort();
        const errors: unknown[] = [];
        for (const cleanup of cleanups.reverse()) {
            try { cleanup(); } catch (error) { errors.push(error); }
        }
        if (errors.length) throw new AggregateError(errors, 'Resource cleanup failed');
    }
}
