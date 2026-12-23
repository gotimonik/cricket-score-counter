/**
 * The map for picking a place: MapLibre (BSD-3) with free OpenFreeMap tiles,
 * no key and no account. The library is one ready-made file in
 * public/vendor, loaded only when someone opens the map: the start of the app
 * stays small, and the build can't break its worker by rewriting it.
 */
const FOLDER = `${process.env.PUBLIC_URL || ""}/vendor/maplibre-gl-5.24.2`;
/** Streets, parks and grounds. The credit line comes with the tiles and must stay visible. */
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

// Only what the picker uses; the full types would need the npm package.
export interface LngLat {
  lng: number;
  lat: number;
}
export interface MapFeature {
  geometry: { type: string; coordinates: unknown };
  properties: Record<string, unknown>;
}
export interface LibreMap {
  on: (event: string, listener: (event: { error?: { message?: string } }) => void) => void;
  getCenter: () => LngLat;
  getZoom: () => number;
  flyTo: (to: { center: [number, number]; zoom: number; duration?: number }) => void;
  addControl: (control: unknown, corner?: string) => void;
  querySourceFeatures: (source: string, options: { sourceLayer: string }) => MapFeature[];
  touchZoomRotate: { disableRotation: () => void };
  resize: () => void;
  remove: () => void;
}
interface MapLibre {
  Map: new (options: Record<string, unknown>) => LibreMap;
  NavigationControl: new (options?: Record<string, unknown>) => unknown;
}

let loading: Promise<MapLibre> | null = null;

const attach = (element: HTMLScriptElement | HTMLLinkElement) =>
  new Promise<void>((resolve, reject) => {
    element.onload = () => resolve();
    element.onerror = () => {
      element.remove();
      reject(new Error("The map couldn't be loaded."));
    };
    document.head.appendChild(element);
  });

export const loadMapLibre = (): Promise<MapLibre> => {
  loading ??= (async () => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = `${FOLDER}/maplibre-gl.css`;
    const js = document.createElement("script");
    js.src = `${FOLDER}/maplibre-gl.js`;
    await Promise.all([attach(css), attach(js)]);
    const lib = (window as unknown as { maplibregl?: MapLibre }).maplibregl;
    // A browser too old for it.
    if (!lib) throw new Error("The map doesn't work on this device.");
    return lib;
  })().catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
};
