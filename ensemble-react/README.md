# Ensemble React

React playground demonstrating EUI through its generated React wrapper components and React-specific value and event patterns.

Part of [Ensemble UI](https://github.com/Ensemble-UI), a product developed by ILECY.

**Looking to use EUI in your own application?** Visit the [Ensemble-ui core repository](https://github.com/Ensemble-UI/Ensemble-ui) for installation, the full component API and examples. Install the unified library from [npm](https://www.npmjs.com/package/@ilecy/ensemble-ui), not this playground.

## Explore the playground

- Select a component from **Explore components** on the home page.
- Try its variants, inputs, selections, controls and interaction examples.
- Use the theme playground on the home page to explore available color schemes and customization.
- Return to the home page to switch between examples.

**Stack:** React 19, TypeScript, Vite, React Router.

## Run locally

This playground is a local debugger for the EUI source. It requires the core repository through its existing `file:../ensemble-ui` dependency; it does not install EUI from npm. No other playground checkout is needed.

Clone the core and this playground as lowercase sibling directories, then install their locked dependencies:

```bash
git clone https://github.com/Ensemble-UI/Ensemble-ui.git ensemble-ui
git clone https://github.com/Ensemble-UI/Ensemble-react.git ensemble-react
(cd ensemble-ui && npm ci --ignore-scripts)
(cd ensemble-react && npm ci --ignore-scripts)
```

If you already have a compatible local checkout, reuse it.

From its `ensemble-ui/` directory, run:

```bash
npm run dev:react
```

Open the URL printed by the server (usually [http://localhost:5173](http://localhost:5173)). Stop the server with Ctrl+C. Keep the development server on localhost.

The producer command builds core and React output, refreshes the local package link and clears Vite caches. Import wrappers from `@ilecy/ensemble-ui/react`; use typed wrapper events and the optional forms hook where appropriate.

Once the local library and relevant adapter are built and synchronized, the following commands can also be run from `ensemble-react/`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local playground. |
| `npm run build` | Compile the playground for production output. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Run the React app’s ESLint checks. |

## Where to look

- `src/pages/` — component demo implementations.
- `src/App.tsx` — application entry or navigation configuration.
- `src/react-contracts.tsx` — integration setup or representative framework contracts.

This repository contains showcase code, not the core component implementation. Report core behavior or public API issues in [Ensemble-ui](https://github.com/Ensemble-UI/Ensemble-ui); report showcase-specific problems here. Include the versions and a reproducible example.

## License and attribution

The EUI library used by this playground is distributed under MIT; see the [core repository's license and third-party notices](https://github.com/Ensemble-UI/Ensemble-ui). The playground's own code and assets are governed by its applicable license and third-party notices; the library license does not automatically cover all showcase assets.

**Ensemble UI — an ILECY product.**
