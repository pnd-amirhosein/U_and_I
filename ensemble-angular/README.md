# Ensemble Angular

Angular playground using the generated standalone Angular component wrappers. It also includes examples of Angular Forms integration.

Part of [Ensemble UI](https://github.com/Ensemble-UI), a product developed by ILECY.

**Looking to use EUI in your own application?** Visit the [Ensemble-ui core repository](https://github.com/Ensemble-UI/Ensemble-ui) for installation, the full component API and examples. Install the unified library from [npm](https://www.npmjs.com/package/@ilecy/ensemble-ui), not this playground.

## Explore the playground

- Select a component from **Explore components** on the home page.
- Try its variants, inputs, selections, controls and interaction examples.
- Use the theme playground on the home page to explore available color schemes and customization.
- Return to the home page to switch between examples.

**Stack:** Angular 20, TypeScript, Angular CLI, EUI Angular wrappers.

## Run locally

This playground is a local debugger for the EUI source. It requires the core repository through its existing `file:../ensemble-ui` dependency; it does not install EUI from npm. No other playground checkout is needed.

Clone the core and this playground as lowercase sibling directories, then install their locked dependencies:

```bash
git clone https://github.com/Ensemble-UI/Ensemble-ui.git ensemble-ui
git clone https://github.com/Ensemble-UI/Ensemble-angular.git ensemble-angular
(cd ensemble-ui && npm ci --ignore-scripts)
(cd ensemble-angular && npm ci --ignore-scripts)
```

If you already have a compatible local checkout, reuse it.

From its `ensemble-ui/` directory, run:

```bash
npm run dev:angular
```

Open the URL printed by the server (usually [http://localhost:4200](http://localhost:4200)). Stop the server with Ctrl+C. Keep the development server on localhost.

The producer command builds EUI and synchronizes a physical local package snapshot so the application and wrappers share the same Angular peers. Import EUI components from `@ilecy/ensemble-ui/angular`; do not initialize the native loader for those same tags.

Once the local library and relevant adapter are built and synchronized, the following commands can also be run from `ensemble-angular/`:

| Command | Purpose |
| --- | --- |
| `npm run start` | Start the local playground. |
| `npm run build` | Compile the playground for production output. |
| `npm test` | Run this Angular application’s tests (configured browser required). |

## Where to look

- `src/app/` — component demo implementations.
- `src/app/app.routes.ts` — application entry or navigation configuration.
- `src/app/forms.component.ts` — integration setup or representative framework contracts.

This repository contains showcase code, not the core component implementation. Report core behavior or public API issues in [Ensemble-ui](https://github.com/Ensemble-UI/Ensemble-ui); report showcase-specific problems here. Include the versions and a reproducible example.

## License and attribution

The EUI library used by this playground is distributed under MIT; see the [core repository's license and third-party notices](https://github.com/Ensemble-UI/Ensemble-ui). The playground's own code and assets are governed by its applicable license and third-party notices; the library license does not automatically cover all showcase assets.

**Ensemble UI — an ILECY product.**
