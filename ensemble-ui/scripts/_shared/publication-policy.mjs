export const packageName = '@ilecy/ensemble-ui';
export function validPublicationIdentity(pkg) {
  return pkg.name === packageName && (
    (pkg.private === true && !Object.hasOwn(pkg, 'publishConfig')) ||
    (pkg.private === false && pkg.publishConfig?.registry === 'https://registry.npmjs.org/' &&
      pkg.publishConfig?.access === 'public' && Object.keys(pkg.publishConfig).length === 2)
  );
}
