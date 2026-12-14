import { getCurrentInstance, onMounted } from 'vue';
import { defineContainer as defineStencilContainer } from '@stencil/vue-output-target/runtime';

// Keep Stencil's generated Vue props, events, slots and v-model implementation.
// Register only after Vue has matched the server DOM (or mounted a client host).
export function defineContainer(tag, register, componentProps = [], emitProps = [], ...rest) {
    if (typeof register !== 'function') throw Error(`Missing registration callback: ${tag}`);
    const propertyNames = componentProps.filter(name => !emitProps.includes(name));
    const component = defineStencilContainer(tag, () => {}, componentProps, emitProps, ...rest);
    const setup = component.setup;
    if (typeof setup !== 'function') throw Error(`Unexpected Vue wrapper setup: ${tag}`);
    component.setup = function (props, context) {
        const instance = getCurrentInstance();
        if (typeof customElements !== "undefined" && instance?.vnode?.el === null && !customElements.get(tag)) register();
        const render = setup.call(this, props, context);
        if (typeof render !== 'function') throw Error(`Unexpected Vue wrapper render: ${tag}`);
        let pendingProps;
        let committed = false;
        onMounted(() => {
            const host = instance?.proxy?.$el;
            if (host?.localName !== tag) throw Error(`Missing mounted Vue host: ${tag}`);
            register();
            // Before definition, Vue may have applied values as attributes rather
            // than typed properties. Replay the explicit upstream render values
            // once against the upgraded host, preserving objects and false/zero.
            if (pendingProps) for (const name of propertyNames) {
                if (Object.hasOwn(pendingProps, name) && name in host) {
                    host[name] = pendingProps[name];
                }
            }
            pendingProps = undefined;
            committed = true;
        });
        return (...args) => {
            const vnode = render(...args);
            if (!committed && typeof customElements !== 'undefined' && !customElements.get(tag)) {
                pendingProps = vnode.props;
            }
            return vnode;
        };
    };
    return component;
}
