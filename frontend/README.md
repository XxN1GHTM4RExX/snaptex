# React + TypeScript + Vite

## SnapTex env (T5)

The browser only ever calls same-origin `/api/...`. Backend target is set in one place:

| Variable | Where | Value |
|---|---|---|
| `BACKEND_URL` | `frontend/.env` (local, gitignored) | `http://localhost:8000` |
| `VITE_API_URL` | Vercel / `.env` | `/api` (optional override; default is `/api`) |

`vercel.json` proxies `/api/*` → `https://snaptex-eu.onrender.com/:path*`; `vite.config.ts` proxies to `BACKEND_URL` in dev. Production target is a single line in `vercel.json`: Vercel's `routes` + `env` expansion was tried on 29 Nov and returned 404 for every `/api/*` request, so it was reverted to `rewrites`. Health check after deploy: `https://snaptex-omega.vercel.app/api/history` should return **422** (`authorization` header required) — that proves the proxy reaches FastAPI. `/api/` alone is a Vercel 404 because the rewrite needs a path segment.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
