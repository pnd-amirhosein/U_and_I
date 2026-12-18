import { essentialIcons } from './generated/essential';
import { deferredNames } from './generated/manifest';

type IconType = keyof typeof deferredNames;
type Registry = Record<string, string>;
type RegistryModule = { icons: Registry };
const loaders: Record<IconType, () => Promise<RegistryModule>> = {
    micro: () => import('./generated/micro'),
    mini: () => import('./generated/mini'),
    outline: () => import('./generated/outline'),
    solid: () => import('./generated/solid'),
};
const known = Object.fromEntries(Object.entries(deferredNames).map(([type, names]) => [type, new Set<string>(names)])) as Record<IconType, Set<string>>;
const loaded = new Map<IconType, Registry>();
const pending = new Map<IconType, Promise<Registry>>();
const own = (registry: Registry, key: string): string => Object.prototype.hasOwnProperty.call(registry, key) ? registry[key] : '';

function load(type: IconType): Promise<Registry> {
    const existing = pending.get(type);
    if (existing) return existing;
    const request = loaders[type]().then(module => {
        loaded.set(type, module.icons);
        return module.icons;
    }).finally(() => pending.delete(type));
    pending.set(type, request);
    return request;
}

/** Synchronous for essential/cached artwork and unknown names; one lazy import per uncached type. */
export function lookupIcon(type: IconType, name: string): string | Promise<string> {
    const key = `${type}/${name}`;
    const essential = own(essentialIcons, key);
    if (essential) return essential;
    if (!Object.prototype.hasOwnProperty.call(known, type) || !known[type].has(name)) return '';
    const registry = loaded.get(type);
    return registry ? own(registry, key) : load(type).then(icons => own(icons, key));
}
