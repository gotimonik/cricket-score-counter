import AuthService from "./AuthService";

export interface FoundPlace {
  name: string;
  /** "Surat, Gujarat, India" */
  detail: string;
  /** Nearest town, "" when it is one itself. */
  town: string;
  lat: number;
  lng: number;
  size: "ground" | "area" | "town";
}

const MapLinkService = {
  /** Places by name, close ones first. Only on a tap, never while typing: the free search allows no more. */
  search: (q: string, near?: { lat: number; lng: number }) =>
    AuthService.request<{ places: FoundPlace[]; /** Only these words of the search were found. */ partial?: string }>(`/place-search?q=${encodeURIComponent(q)}${near ? `&lat=${near.lat.toFixed(2)}&lng=${near.lng.toFixed(2)}` : ""}`, { method: "GET" }),
  /** The full Google Maps link behind a short one (maps.app.goo.gl). */
  full: (url: string) => AuthService.request<{ mapUrl: string }>(`/map-link?url=${encodeURIComponent(url)}`, { method: "GET" }),
};

export default MapLinkService;
