/**
 * T5 — single backend base for the browser.
 *
 * The client always calls the same origin: `/api/...`. In production Vercel
 * proxies `/api/*` to `${BACKEND_URL}` (see frontend/vercel.json); in dev
 * Vite proxies it to `BACKEND_URL` from .env (see vite.config.ts).
 * No backend hostname is baked into the JS bundle.
 *
 * VITE_API_URL is an optional override for unusual deployments only.
 */
export const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')
