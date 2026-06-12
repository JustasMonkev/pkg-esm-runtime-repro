## Reproduction

The fixture app contains two local packages under `app/node_modules`:

- `app/node_modules/esm-only` has only an `import` export condition.
- `app/node_modules/req-mjs` has a `require` condition pointing at an `.mjs` file.

The app entrypoints are:

- `app/app-a.mjs` imports `esm-only`.
- `app/app-b.mjs` imports `req-mjs`.

`npm run e2e` verifies that both entrypoints work under plain Node, then builds
each entrypoint with `@yao-pkg/pkg` and verifies the packaged binaries reproduce
the startup failures from `ISSUE.md`.

## Setup

```bash
npm install
npm run e2e
```
