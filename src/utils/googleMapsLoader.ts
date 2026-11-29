/**
 * Loads the Google Maps JavaScript API (Places library) on demand, only when
 * a location field actually needs suggestions. The key comes from
 * REACT_APP_GOOGLE_MAPS_API_KEY; without it, callers fall back to plain text.
 *
 * Uses Places API (New) (AutocompleteSuggestion / Place.fetchFields), which
 * new Google Cloud projects must use: the older AutocompleteService isn't
 * available to them.
 */

const API_KEY = (process.env.REACT_APP_GOOGLE_MAPS_API_KEY ?? "").trim();

export const hasGoogleMapsKey = API_KEY.length > 0;

// The Maps API has no bundled types here; keep its surface small and untyped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type PlacesLibrary = any;

let placesPromise: Promise<PlacesLibrary> | null = null;
let authFailed = false;

/** True once Google has rejected the key (wrong key, API not enabled, referrer not allowed). */
export const googleMapsAuthFailed = () => authFailed;

export function loadPlacesLibrary(): Promise<PlacesLibrary> {
  if (!hasGoogleMapsKey) return Promise.reject(new Error("Google Maps API key is not set"));
  if (authFailed) return Promise.reject(new Error("Google Maps rejected the API key"));
  if (placesPromise) return placesPromise;

  placesPromise = new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const importPlaces = () => w.google.maps.importLibrary("places").then(resolve, reject);
    if (w.google?.maps?.importLibrary) {
      importPlaces();
      return;
    }
    // Google calls this global when the key is invalid or not allowed here.
    w.gm_authFailure = () => {
      authFailed = true;
      console.warn("Google Maps: the API key was rejected. Check REACT_APP_GOOGLE_MAPS_API_KEY, that Places API (New) is enabled, and the key's website restrictions.");
    };
    const callback = "__cscGoogleMapsReady";
    w[callback] = importPlaces;
    const script = document.createElement("script");
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(API_KEY)}` +
      `&loading=async&libraries=places&v=weekly&callback=${callback}`;
    script.async = true;
    script.onerror = () => {
      placesPromise = null;
      reject(new Error("Google Maps failed to load"));
    };
    document.head.appendChild(script);
  });
  return placesPromise;
}
