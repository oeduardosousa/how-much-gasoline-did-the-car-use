/**
 * Loads the Maps JavaScript API once, on demand, with the restricted browser
 * key. The only key allowed in the browser bundle. Nothing loads until a
 * visitor types a place or a route is found, so a page view costs nothing.
 */
const BROWSER_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY ?? "";
/** Google's demo id works for development; set a real Map ID for production. */
export const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";
const LOAD_TIMEOUT_MS = 10_000;

let loading: Promise<void> | null = null;
let failed = false;

export function mapsConfigured(): boolean {
  return BROWSER_KEY.length > 0 && !failed;
}

declare global {
  interface Window {
    __fuelMapsReady?: () => void;
    gm_authFailure?: () => void;
  }
}

function loadScript(language: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("maps load timeout")), LOAD_TIMEOUT_MS);
    window.__fuelMapsReady = () => {
      window.clearTimeout(timer);
      resolve();
    };
    // Google calls this when the key is refused (wrong referrer, API not enabled, quota).
    window.gm_authFailure = () => {
      failed = true;
    };
    const params = new URLSearchParams({
      key: BROWSER_KEY,
      v: "weekly",
      loading: "async",
      callback: "__fuelMapsReady",
      language,
      region: "BR",
    });
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("maps script failed"));
    };
    document.head.append(script);
  });
}

/** Resolves once `google.maps.importLibrary` is ready. Rejects when Maps is not configured or fails. */
export function loadMaps(language: string): Promise<void> {
  if (!mapsConfigured()) return Promise.reject(new Error("maps not configured"));
  loading ??= loadScript(language).catch((error) => {
    failed = true;
    throw error;
  });
  return loading;
}

export function mapsFailed(): boolean {
  return failed;
}
