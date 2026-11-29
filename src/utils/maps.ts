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
      /^maps\.google\.[a-z.]+$/.test(host) ||
      (/^google\.[a-z.]+$/.test(host) && url.pathname.startsWith("/maps"))
    );
  } catch {
    return false;
  }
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
