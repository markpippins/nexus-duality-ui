/**
 * Env-configurable backend target normalization for duality-ui.
 *
 * Vite exposes only VITE_* variables through import.meta.env; each module
 * reads its own static VITE_* property so SSR/test transforms can inline it.
 * Host-local systemd drop-ins can therefore point the UI at another
 * deployment (for example the iridium moleculer twins) without editing
 * tracked files. Defaults keep the original localhost URLs.
 */

/** Trim whitespace and trailing slashes; blank values fall back. */
export function normalizeTarget(value: string | undefined, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().replace(/\/+$/, '');
  return trimmed || fallback;
}
