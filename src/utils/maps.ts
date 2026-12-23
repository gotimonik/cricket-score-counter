/**
 * Google Maps helpers for tournament venues. No API key needed: links use
 * the public Maps URLs, and the preview uses the keyless embed endpoint.
 */

type Venue = { location?: string; mapUrl?: string | null };

/** True for links copied from Google Maps (Share → Copy link, or the address bar). */
export const isGoogleMapsUrl = (value: string) => {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    return (
      host === "maps.app.goo.gl" ||
      (host === "goo.gl" && url.pathname.startsWith("/maps")) ||
      // google.com, google.in, google.co.uk, google.com.au; not google.com.somewhere-else.net
      /^maps\.google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/.test(host) ||
      (/^google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/.test(host) && url.pathname.startsWith("/maps"))
    );
  } catch {
    return false;
  }
};

/**
 * A Google Maps link anywhere in pasted text, and the words around it: what
 * Google Maps shares can be "Shivaji Park https://maps.app.goo.gl/…".
 */
export const findMapsLink = (text: string): { mapUrl: string; words: string } | null => {
  for (const match of text.match(/https?:\/\/\S+/gi) ?? []) {
    const link = match.replace(/[)\]}>.,;!'"]+$/, "");
    if (isGoogleMapsUrl(link)) {
      return { mapUrl: link, words: text.replace(match, " ").replace(/\s+/g, " ").trim().replace(/[,:\-–]+$/, "").trim() };
    }
  }
  return null;
};

const COORDS = /^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/;

/** The name of the place in a full Google Maps link, or "" (short links and dropped pins have none). */
export const placeNameIn = (mapUrl: string): string => {
  try {
    const url = new URL(mapUrl);
    const path = url.pathname.match(/\/maps\/(?:place|search)\/([^/@]+)/)?.[1];
    const raw = path ? decodeURIComponent(path.replace(/\+/g, " ")) : url.searchParams.get("q") || url.searchParams.get("query") || "";
    // A long address: its first two parts say enough.
    const name = raw.split(",").slice(0, 2).map((part) => part.trim()).filter(Boolean).join(", ");
    // A pin without a name is coordinates: "19.02,72.84" or 19°01'37.0"N.
    return !name || COORDS.test(name) || /\d°\d/.test(name) ? "" : name;
  } catch {
    return "";
  }
};

/** The link for a spot picked on our own map. */
export const mapsPinUrl = ({ lat, lng }: { lat: number; lng: number }) =>
  `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;

/** The coordinates in a full Google Maps link, or null. */
export const pinIn = (mapUrl: string): { lat: number; lng: number } | null => {
  const [lat, lng] = mapUrl ? mapsQueryFor({ mapUrl }).split(",").map(Number) : [];
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
};

type NamedPoint = { geometry: { type: string; coordinates: unknown }; properties: Record<string, unknown> };
const GROUNDS = ["stadium", "pitch", "park", "sports_centre", "playground", "school", "college"];
const AREAS = ["suburb", "quarter", "neighbourhood", "village", "hamlet"];
const TOWNS = ["city", "town"];

/**
 * What to call a spot, from the names drawn on the map around it: a ground
 * within 200 m, else the area, then the town. "" when there is nothing near.
 */
export const nameNear = (at: { lat: number; lng: number }, pois: NamedPoint[], places: NamedPoint[]): string => {
  const nearest = (points: NamedPoint[], classes: string[], within: number) => {
    let best = { name: "", metres: within };
    points.forEach(({ geometry, properties }) => {
      const name = String(properties["name:latin"] || properties.name || "").trim();
      if (!name || geometry.type !== "Point") return;
      if (!classes.includes(String(properties.class)) && !classes.includes(String(properties.subclass))) return;
      const [lng, lat] = geometry.coordinates as [number, number];
      const metres = Math.hypot((lat - at.lat) * 111320, (lng - at.lng) * 111320 * Math.cos((at.lat * Math.PI) / 180));
      if (metres < best.metres) best = { name, metres };
    });
    return best.name;
  };
  const spot = nearest(pois, GROUNDS, 200) || nearest(places, AREAS, 3000);
  const town = nearest(places, TOWNS, 25000);
  return [spot, town].filter((name, i, all) => name && all.indexOf(name) === i).join(", ");
};

/** Search link for a typed place, e.g. to find it and copy the share link. */
export const mapsSearchUrl = (query: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;

/** Where "Open in Google Maps" goes: the organizer's link, else a search for the location text. */
export const mapsLinkFor = ({ location, mapUrl }: Venue) =>
  mapUrl?.trim() ? mapUrl.trim() : location?.trim() ? mapsSearchUrl(location) : "";

/** Turn-by-turn directions to the venue. */
export const mapsDirectionsUrlFor = (venue: Venue) => {
  const query = mapsQueryFor(venue);
  return query
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`
    : mapsLinkFor(venue);
};

/**
 * Best "place" to point an embed or directions at: coordinates or the place
 * query inside a full Maps link when we can read them, else the location text.
 * Short links (maps.app.goo.gl) can't be read without following them, so
 * those fall back to the location text for the preview.
 */
export const mapsQueryFor = ({ location, mapUrl }: Venue) => {
  const raw = mapUrl?.trim();
  if (raw) {
    try {
      const url = new URL(raw);
      // The pin itself (!3d…!4d…); the "@" is only the middle of the screen.
      const pin = `${url.pathname}${url.search}`.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
      if (pin) return `${pin[1]},${pin[2]}`;
      const q = url.searchParams.get("q") || url.searchParams.get("query") || url.searchParams.get("destination");
      if (q) return q;
      // /maps/place/<name>/@lat,lng,zoom  or  .../@lat,lng,zoom
      const at = url.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
      if (at) return `${at[1]},${at[2]}`;
      const place = url.pathname.match(/\/maps\/place\/([^/]+)/);
      if (place) return decodeURIComponent(place[1].replace(/\+/g, " "));
    } catch {
      // fall through to the location text
    }
  }
  return location?.trim() ?? "";
};

/** Keyless Google Maps embed for an <iframe>. */
export const mapsEmbedUrlFor = (venue: Venue) => {
  const query = mapsQueryFor(venue);
  return query ? `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed` : "";
};
