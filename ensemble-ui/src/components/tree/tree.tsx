import { plainKey, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Component, Prop, h, Host, Element, State } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { TreeData } from 'packages/core/utils/helpers/types';

@Component({
    tag: 'eui-tree',
    styleUrl: './tree.scss',
    shadow: false,
})
export class EUITree {

    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() collapse: boolean = false;
    @Prop() data: TreeData[] = [];

    @State() private refresh = 0;
    @State() selected?: TreeData

    private activePath?: string;
    private expanded = new WeakSet<TreeData>();

    private isExpanded(node: TreeData) {

        if (!node.id) return true;
        return this.expanded.has(node);
    }

    private toggle(node: TreeData) {

        if (!node.Children?.length)
            this.selected = node;

        if (this.collapse && node.Children?.length && node.id) {
            if (this.expanded.has(node))
                this.expanded.delete(node);
            else
                this.expanded.add(node);
            this.refresh++;
            return;
        }
        node.Action?.();

    }

    private visiblePaths(nodes = this.data, prefix = ''): string[] {
        return nodes.flatMap((node, i) => {
            const path = `${prefix}${i}`;
            return [path, ...(!this.collapse || this.isExpanded(node) ? this.visiblePaths(node.Children ?? [], `${path}.`) : [])];
        });
    }

    private focusPath(path: string, move = true) {
        this.activePath = path;
        const items = Array.from(this.hostEl.querySelectorAll<HTMLElement>('[data-eui-tree-path]'))
            .filter(item => item.closest('eui-tree') === this.hostEl);
        for (const item of items) {
            const active = item.getAttribute('data-eui-tree-path') === path;
            item.tabIndex = active ? 0 : -1;
            if (active && move) item.focus();
        }
    }

    private treeKey(event: KeyboardEvent, node: TreeData, path: string, expanded: boolean) {
        if (event.target !== event.currentTarget || !plainKey(event)) return;
        const paths = this.visiblePaths();
        const index = paths.indexOf(path);
        const rtl = this.hostEl.ownerDocument?.defaultView?.getComputedStyle(event.currentTarget as HTMLElement).direction === 'rtl';
        const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
        const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
        let next: string | undefined;
        if (event.key === 'Enter' || event.key === ' ') {
            if (!event.repeat) this.toggle(node);
        } else if (event.key === 'ArrowDown') next = paths[index + 1];
        else if (event.key === 'ArrowUp') next = paths[index - 1];
        else if (event.key === 'Home') next = paths[0];
        else if (event.key === 'End') next = paths[paths.length - 1];
        else if (event.key === forward) {
            if (node.Children?.length) {
                if (!expanded) this.toggle(node);
                else next = `${path}.0`;
            }
        } else if (event.key === backward) {
            if (expanded && this.collapse && node.id && node.Children?.length) this.toggle(node);
            else if (path.includes('.')) next = path.slice(0, path.lastIndexOf('.'));
        } else return;
        event.preventDefault(); event.stopPropagation();
        if (next && paths.includes(next)) this.focusPath(next);
    }

    private renderNode(node: TreeData, path: string, visible = true) {

        const selected = node == this.selected

        const expanded = !this.collapse || this.isExpanded(node);

        const hasChildren = !!node.Children?.length;

        return (
            <li role="treeitem" aria-label={node.Title} aria-selected={!hasChildren ? String(selected) : undefined}
                aria-expanded={hasChildren ? String(expanded) : undefined}
                data-eui-tree-path={path} tabindex={visible && path === this.activePath ? 0 : -1}
                onFocus={(event) => { if (event.target === event.currentTarget) this.focusPath(path, false); }}
                onKeyDown={(event) => this.treeKey(event, node, path, expanded)}>
                <div
                    class={{
                        "tree-item": true,
                        expanded,
                        "has-children": hasChildren,
                        "selected": selected
                    }}
                    onClick={() => { this.focusPath(path); this.toggle(node); }}>

                    <span class="title">{node.Title}</span>
                    {this.collapse && hasChildren &&
                        <eui-icon class={{ chevron: true, expanded }} name="chevron-right" type="mini" />
                    }
                </div>
                {hasChildren &&
                    <ul role="group" aria-hidden={!expanded ? "true" : undefined} {...(!expanded ? { inert: true } : {})}
                        class={{
                            children: true,
                            expanded
                        }}>
                        {node.Children!.map((child, i) =>
                            this.renderNode(child, `${path}.${i}`, visible && expanded)
                        )}
                    </ul>
                }
            </li>
        );
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['collapse', 'data']);

        const paths = this.visiblePaths();
        if (!this.activePath || !paths.includes(this.activePath)) this.activePath = paths[0];
        return (
            <Host>
                <div
                    {...attrs} {...this.nativeAttrs}
                    style={parseStyleString(this.styleValue)}
                    class={{
                        tre: true,
                        "tre--collapse": this.collapse
                    }}>

                    <ul class="tree" role="tree" aria-label={this.nativeAttrs?.['aria-label'] ?? attrs['aria-label'] ?? navigationName(this.hostEl, 'Tree', 'درخت')}>
                        {this.data.map((node, i) =>
                            this.renderNode(node, String(i))
                        )}
                    </ul>
                </div>
            </Host>
        );
    }
}