/// <reference types="vite/client" />

/**
 * Types for `import.meta.env` (Vite). Without this file `tsc` (and so `npm run build`) fails with "Property 'env' does not exist on type
 * 'ImportMeta'". It is committed on purpose: `.gitignore` ignores generated `src/**\/*.d.ts` files and makes an exception for this one.
 * The app reads no custom VITE_ variables. Runtime settings come from /config.js (public/config.js, rewritten at container start).
 */
interface Window {
  __BOLDIDP_CONFIG__?: { syncfusionLicenseKey?: string };
}
