import { CleanupScope } from '../lifecycle';
import { themeChangeEvent } from '../../../theme/themeStyle';

/** Observe typography-sensitive geometry during a mounted Calendar view's lifetime. */
export function observeCalendarGeometry(host: HTMLElement, scope: CleanupScope, update: (hour: number, cardHeight?: number) => void): void {
    const signal = scope.reset();
    const view = host.ownerDocument?.defaultView;
    const hour = host.querySelector<HTMLElement>('.day-time');
    const card = host.querySelector<HTMLElement>('.month-card-container');
    if (!view || !hour) return;
    const measure = () => {
        if (signal.aborted || !host.isConnected) return;
        const height = parseFloat(view.getComputedStyle(hour).height);
        if (!Number.isFinite(height) || height <= 0) return;
        const cardHeight = card?.getBoundingClientRect().height;
        update(height, cardHeight !== undefined && Number.isFinite(cardHeight) && cardHeight > 0 ? cardHeight : undefined);
    };
    measure();
    host.ownerDocument.addEventListener(themeChangeEvent, measure, { signal });
    if (typeof view.ResizeObserver === 'function') {
        const observer = new view.ResizeObserver(measure);
        observer.observe(hour);
        if (card) observer.observe(card);
        scope.add(() => observer.disconnect(), signal);
    }
}
