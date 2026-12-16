/**
 * T25 3.2 (R-A-2026-08-15-008) — endpoint resolution for duality-ui.
 *
 * Resolution precedence:
 *   localStorage (explicit user override) > VITE_* env target (host-local
 *   systemd drop-in) > runtime lookup (terrain /api/v1/lookup/{unit}) >
 *   legacy localhost literal.
 *
 * The env/legacy value is returned synchronously so callers always have a
 * URL; the lookup refines it once it returns (3s timeout, silent on failure).
 * When an explicit VITE_* env target is set, it is authoritative and lookup
 * does not override it — otherwise a terrain lookup returning localhost would
 * defeat a host-local drop-in target.
 */

import { normalizeTarget } from './targets';

const LOOKUP_URL = normalizeTarget(
  (import.meta as any)?.env?.VITE_LOOKUP_URL,
  'http://localhost:8084',
);

function localStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function resolveEndpoint(
  unit: string,
  envTarget: string | undefined,
  legacyDefault: string,
): { initial: string; refine: () => Promise<string | null> } {
  const overrideKey = `nexus_${unit}_base_url`;
  const override = localStorageGet(overrideKey);
  const initial = normalizeTarget(
    override || undefined,
    normalizeTarget(envTarget, legacyDefault),
  );

  const refine = async (): Promise<string | null> => {
    if (localStorageGet(overrideKey)) {
      return null; // explicit user override wins; do not refine
    }
    if (normalizeTarget(envTarget, '')) {
      return null; // VITE_* env target is authoritative; do not override
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3000);
    try {
      const res = await fetch(`${LOOKUP_URL}/api/v1/lookup/${encodeURIComponent(unit)}`, {
        signal: ctrl.signal,
      });
      if (!res.ok) return null;
      const d = await res.json();
      const eps = d.endpoints || [];
      const e = eps.find((x: any) => x.instance === d.preferred) || eps[0];
      if (!e || !e.port) return null;
      return `${e.scheme || 'http'}://${e.ip || e.host}:${e.port}`;
    } catch {
      return null; // lookup down -> env/legacy fallback stays
    } finally {
      clearTimeout(t);
    }
  };

  return { initial, refine };
}

/** nebula-srv (:3101) — env `VITE_NEBULA_SRV_TARGET`, refined by lookup only when unset. */
export const NEBULA_SRV = resolveEndpoint(
  'nebula-srv',
  (import.meta as any)?.env?.VITE_NEBULA_SRV_TARGET,
  'http://localhost:3101',
);
