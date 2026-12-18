/** Textarea's native API normalizes CRLF and lone CR to LF. Keep comparisons,
 * validation and reset defaults in that same domain without rewriting parent props. */
export function normalizeMultiline(value: string): string {
    return value.replace(/\r\n?/g, '\n');
}

/** Track one native IME session. Never rewrite the DOM during an active draft
 * unless the application explicitly supersedes it or interaction becomes locked. */
export class TextComposition {
    private active = false;
    private canceled = false;
    private accepted = '';
    private trailing?: string;
    private revision = 0;

    get drafting() { return this.active && !this.canceled; }
    get pending() { return this.active; }
    get version() { return this.revision; }

    start(accepted: string) {
        this.active = true;
        this.canceled = false;
        this.accepted = accepted;
        this.trailing = undefined;
        this.revision++;
    }

    supersede(value: string) {
        if (this.active && this.accepted !== value) this.cancel();
    }

    cancel() {
        if (this.active) this.canceled = true;
        this.revision++;
    }

    clear() {
        this.active = false;
        this.canceled = false;
        this.accepted = '';
        this.trailing = undefined;
        this.revision++;
    }

    /** A normal new edit must not be mistaken for the trailing IME input. */
    beforeInput(event: InputEvent) {
        if (!event.isComposing && !/composition/i.test(event.inputType ?? '')) this.trailing = undefined;
    }

    input(value: string, composing: boolean, accepted: string): 'draft' | 'ignore' | 'commit' {
        if (composing && !this.active) this.start(accepted);
        if (this.active) return this.canceled ? 'ignore' : 'draft';
        const duplicate = this.trailing === value;
        this.trailing = undefined;
        return duplicate ? 'ignore' : 'commit';
    }

    finish(value: string): boolean {
        if (!this.active) return false;
        const commit = !this.canceled;
        this.active = false;
        this.canceled = false;
        this.accepted = '';
        this.trailing = value;
        this.revision++;
        return commit;
    }
}

/** Stencil may assign native boolean properties rather than set attributes.
 * An empty HTML attribute means true, whereas an explicit false omits it. */
export function normalizeTextFieldAttributes(attrs: Record<string, unknown>): Record<string, unknown> {
    const result = { ...attrs };
    for (const [key, value] of Object.entries(attrs)) {
        const name = key.toLowerCase();
        if (!['required', 'multiple', 'autofocus'].includes(name)) continue;
        delete result[key];
        result[name] = value !== false && value != null;
    }
    return result;
}
