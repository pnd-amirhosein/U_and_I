// Public component types. Use the loader or framework-specific entry points
// to register components at runtime.
export * from './components';
export type { Components } from './components';

// Stencil's auto-registration bundle provides this function at runtime.
export declare function setNonce(nonce: string): void;
