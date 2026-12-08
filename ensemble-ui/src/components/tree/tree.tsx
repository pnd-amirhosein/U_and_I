import { NavigationFocusRecovery, plainKey, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Component, Prop, h, Host, Element, State } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { TreeData } from 'packages/core/utils/helpers/types';

interface TreeRow {
    node: TreeData;
    path: string;
    children: TreeRow[];
}

/** Displays hierarchical data with expandable and collapsible branches. */
@Component({
    tag: 'eui-tree',
    styleUrl: './tree.scss',
    shadow: false,
})
export class EUITree {

    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Enables expandable/collapsible branches; expandable nodes use their id. */
    @Prop() collapse: boolean = false;
    /** Hierarchical tree nodes with Title, optional id, Action callback and Children. */
    @Prop() data: TreeData[] = [];

    @State() private refresh = 0;
    @State() selected?: TreeData

    private activePath?: string;
    private activeNode?: TreeData;
    private expanded = new WeakSet<TreeData>();

    private isExpanded(node: TreeData) {

        if (!node.id) return true;
        return this.expanded.has(node);
    }

    private toggle(node: TreeData, hasChildren = this.rows(node.Children, '', new Set([node])).length > 0) {

        if (!hasChildren)
            this.selected = node;

        if (this.collapse && hasChildren && node.id) {
            if (this.expanded.has(node))
                this.expanded.delete(node);
            else
                this.expanded.add(node);
            this.refresh++;
            return;
        }
        if (typeof node.Action === 'function') node.Action();

    }

    // Keep source indices and object identities. Only ancestor back-edges
    // are excluded: the same record may legitimately occur in two branches.
    private rows(nodes: unknown, prefix = '', ancestors = new Set<TreeData>(), depth = 0): TreeRow[] {
        if (!Array.isArray(nodes) || depth >= 128) return [];
        const result: TreeRow[] = [];
        nodes.forEach((node: TreeData, i) => {
            if (!node || typeof node !== 'object' || Array.isArray(node) || ancestors.has(node)) return;
            const path = `${prefix}${i}`;
            ancestors.add(node);
            try { result.push({ node, path, children: this.rows(node.Children, `${path}.`, ancestors, depth + 1) }); }
            finally { ancestors.delete(node); }
        });
        return result;
    }

    private visibleRows(rows = this.rows(this.data)): TreeRow[] {
        const visible: TreeRow[] = [];
        const visit = (branch: TreeRow[]) => {
            for (const row of branch) {
                visible.push(row);
                if (!this.collapse || this.isExpanded(row.node)) visit(row.children);
            }
        };
        visit(rows);
        return visible;
    }

    private currentRow(path: string, node: TreeData, visible = this.visibleRows()): TreeRow | undefined {
        return visible.find(row => row.path === path && row.node === node);
    }

    private focusPath(path: string, move = true, visible = this.visibleRows()) {
        const row = visible.find(row => row.path === path);
        if (!row) return;
        this.activePath = path;
        this.activeNode = row.node;
        const items = Array.from(this.hostEl.querySelectorAll<HTMLElement>('[data-eui-tree-path]'))
            .filter(item => item.closest('eui-tree') === this.hostEl);
        for (const item of items) {
            const active = item.getAttribute('data-eui-tree-path') === path;
            const tabIndex = active ? 0 : -1;
            if (item.tabIndex !== tabIndex) item.tabIndex = tabIndex;
            if (active && move) item.focus();
        }
    }

    private treeKey(event: KeyboardEvent, node: TreeData, path: string, expanded: boolean) {
        if (event.target !== event.currentTarget || !plainKey(event)) return;
        const visible = this.visibleRows();
        const row = this.currentRow(path, node, visible);
        if (!row) return;
        expanded = !this.collapse || this.isExpanded(node);
        const paths = visible.map(row => row.path);
        const index = paths.indexOf(path);
        const rtl = this.hostEl.ownerDocument?.defaultView?.getComputedStyle(event.currentTarget as HTMLElement).direction === 'rtl';
        const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
        const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
        let next: string | undefined;
        if (event.key === 'Enter' || event.key === ' ') {
            if (!event.repeat) this.toggle(node, row.children.length > 0);
        } else if (event.key === 'ArrowDown') next = paths[index + 1];
        else if (event.key === 'ArrowUp') next = paths[index - 1];
        else if (event.key === 'Home') next = paths[0];
        else if (event.key === 'End') next = paths[paths.length - 1];
        else if (event.key === forward) {
            if (row.children.length) {
                if (!expanded) this.toggle(node, row.children.length > 0);
                else next = row.children[0]?.path;
            }
        } else if (event.key === backward) {
            if (expanded && this.collapse && node.id && row.children.length) this.toggle(node, row.children.length > 0);
            else if (path.includes('.')) next = path.slice(0, path.lastIndexOf('.'));
        } else return;
        event.preventDefault(); event.stopPropagation();
        if (next && paths.includes(next)) this.focusPath(next, true, visible);
    }

    private renderNode(row: TreeRow, visible = true) {
        const { node, path, children } = row;

        const selected = node == this.selected

        const expanded = !this.collapse || this.isExpanded(node);

        const hasChildren = children.length > 0;
        const title = typeof node.Title === 'string' ? node.Title : navigationName(this.hostEl, 'Untitled item', 'مورد بدون عنوان');

        return (
            <li key={path} role="treeitem" aria-label={title} aria-selected={!hasChildren ? String(selected) : undefined}
                aria-expanded={hasChildren ? String(expanded) : undefined}
                data-eui-tree-path={path} tabindex={visible && path === this.activePath ? 0 : -1}
                onFocus={(event) => { if (event.target === event.currentTarget) { const visible = this.visibleRows(); if (this.currentRow(path, node, visible)) this.focusPath(path, false, visible); } }}
                onKeyDown={(event) => this.treeKey(event, node, path, expanded)}>
                <div
                    class={{
                        "tree-item": true,
                        expanded,
                        "has-children": hasChildren,
                        "selected": selected
                    }}
                    onClick={() => { const visible = this.visibleRows(); const current = this.currentRow(path, node, visible); if (current) { this.focusPath(path, true, visible); this.toggle(node, current.children.length > 0); } }}>

                    <span class="title">{title}</span>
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
                        {children.map(child =>
                            this.renderNode(child, visible && expanded)
                        )}
                    </ul>
                }
            </li>
        );
    }

    private focusRecovery = new NavigationFocusRecovery();

    componentWillRender() { this.focusRecovery.capture(this.hostEl, '[role="treeitem"]'); }
    componentDidRender() { this.focusRecovery.restore(this.hostEl, '[role="treeitem"][tabindex="0"]'); }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['collapse', 'data']);

        const rows = this.rows(this.data);
        const visible = this.visibleRows(rows);
        const active = visible.find(row => row.path === this.activePath && row.node === this.activeNode)
            ?? visible.find(row => row.node === this.activeNode)
            ?? visible.find(row => row.path === this.activePath)
            ?? visible[0];
        this.activePath = active?.path;
        this.activeNode = active?.node;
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
                        {rows.map(row =>
                            this.renderNode(row)
                        )}
                    </ul>
                </div>
            </Host>
        );
    }
}