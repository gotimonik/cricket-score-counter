import "@testing-library/jest-dom";
import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import PlaceField, { type Place } from "../PlaceField";
import MapLinkService from "../../../services/MapLinkService";
import { findMapsLink, mapsPinUrl, mapsQueryFor, nameNear, pinIn, placeNameIn } from "../../../utils/maps";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));

const mockMap: Record<string, any> = { listeners: {} };
jest.mock("../../../utils/mapLibre", () => ({
  MAP_STYLE_URL: "style",
  loadMapLibre: () => (mockMap.broken ? Promise.reject(new Error("x")) : Promise.resolve({
    NavigationControl: class {},
    Map: class {
      touchZoomRotate = { disableRotation: () => undefined };
      constructor(options: unknown) { mockMap.options = options; mockMap.zoom = 5; }
      on(event: string, listener: () => void) { mockMap.listeners[event] = listener; }
      getCenter() { return { lat: 21.1411, lng: 72.7712 }; }
      getZoom() { return mockMap.zoom; }
      querySourceFeatures(_: string, { sourceLayer }: { sourceLayer: string }) { return sourceLayer === "place" ? mockMap.places : []; }
      flyTo(to: unknown) { mockMap.flownTo = to; }
      addControl() {}
      resize() {}
      remove() {}
    },
  })),
}));
const point = (lat: number, lng: number, name: string, kind: string) => ({ geometry: { type: "Point", coordinates: [lng, lat] }, properties: { name, class: kind } });

const FULL = "https://www.google.com/maps/place/Shivaji+Park,+Dadar+West,+Mumbai,+Maharashtra+400028/@19.0268,72.8384,17z/data=!3m1!4b1!4m6!3m5!1s0x3be7:0x1!8m2!3d19.0269!4d72.8386";
const SHORT = "https://maps.app.goo.gl/AbC123xyz";
let now: Place;
const Form = ({ start = { name: "", mapUrl: "" } }: { start?: Place }) => {
  const [value, setValue] = useState(start);
  now = value;
  return <PlaceField label="Where" value={value} onChange={setValue} maxLength={60} />;
};
const paste = (label: string, text: string) => fireEvent.paste(screen.getByLabelText(label), { clipboardData: { getData: () => text } });
afterEach(() => jest.restoreAllMocks());

test("reading Google Maps links", () => {
  expect(placeNameIn(FULL)).toBe("Shivaji Park, Dadar West");
  expect(placeNameIn("https://www.google.com/maps/place/19%C2%B001'37.0%22N+72%C2%B050'19.0%22E/@19.02,72.83,17z")).toBe("");
  expect(placeNameIn("https://maps.google.com/?q=19.0269,72.8386")).toBe("");
  expect(placeNameIn(SHORT)).toBe("");
  expect(findMapsLink(`Azad Maidan, ${SHORT}.`)).toEqual({ mapUrl: SHORT, words: "Azad Maidan" });
  expect(findMapsLink("https://example.com/maps and https://google.com.evil.test/maps")).toBeNull();
  // The pin, not the middle of the screen.
  expect(mapsQueryFor({ location: "", mapUrl: FULL })).toBe("19.0269,72.8386");
});

test("a full link pasted into the box fills the name; it can be taken out again", () => {
  render(<Form />);
  paste("Where", FULL);
  expect(now).toEqual({ name: "Shivaji Park, Dadar West", mapUrl: FULL });
  expect(screen.getByRole("link", { name: "Check" })).toHaveAttribute("href", FULL);
  fireEvent.click(screen.getByRole("button", { name: "Remove exact place" }));
  expect(now).toEqual({ name: "Shivaji Park, Dadar West", mapUrl: "" });
});

test("a short link is read by the server, and never replaces what was typed", async () => {
  const full = jest.spyOn(MapLinkService, "full").mockResolvedValue({ mapUrl: FULL });
  const { unmount } = render(<Form />);
  fireEvent.click(screen.getByRole("button", { name: /Add map link/ }));
  fireEvent.change(screen.getByLabelText("Google Maps link"), { target: { value: "hello" } });
  expect(screen.getByText("That isn't a Google Maps link yet.")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Google Maps link"), { target: { value: SHORT } });
  await waitFor(() => expect(now).toEqual({ name: "Shivaji Park, Dadar West", mapUrl: FULL }));
  expect(full).toHaveBeenCalledWith(SHORT);
  unmount();

  render(<Form start={{ name: "Our ground", mapUrl: "" }} />);
  paste("Where", SHORT);
  await waitFor(() => expect(now).toEqual({ name: "Our ground", mapUrl: FULL }));
});

test("an older server or no network: the short link is kept as it is", async () => {
  jest.spyOn(MapLinkService, "full").mockRejectedValue(new Error("404"));
  render(<Form />);
  paste("Where", SHORT);
  expect(await screen.findByText("Exact place added")).toBeInTheDocument();
  expect(now).toEqual({ name: "", mapUrl: SHORT });
});

test("a name for a spot: the ground, else the area, then the town", () => {
  const at = { lat: 21.1411, lng: 72.7712 };
  const places = [point(21.145, 72.775, "Vesu", "suburb"), point(21.17, 72.83, "Surat", "city"), point(19, 72.8, "Mumbai", "city")];
  expect(nameNear(at, [point(21.1412, 72.7713, "Lalbhai Stadium", "stadium"), point(21.1411, 72.7712, "ATM", "bank")], places)).toBe("Lalbhai Stadium, Surat");
  expect(nameNear(at, [point(21.2, 72.9, "Far Stadium", "stadium")], places)).toBe("Vesu, Surat");
  expect(nameNear({ lat: 0, lng: 0 }, [], places)).toBe("");
  expect(pinIn(mapsPinUrl(at))).toEqual(at);
  expect(pinIn(FULL)).toEqual({ lat: 19.0269, lng: 72.8386 });
  expect(pinIn(SHORT)).toBeNull();
});

test("choosing on the map: zoom in first, my location, and the pin is saved as a Google Maps link", async () => {
  mockMap.places = [point(21.145, 72.775, "Vesu", "suburb"), point(21.17, 72.83, "Surat", "city")];
  (navigator as any).geolocation = { getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 21.2, longitude: 72.8 } }) };
  render(<Form />);
  fireEvent.click(screen.getByRole("button", { name: "Choose on map" }));
  await waitFor(() => expect(mockMap.listeners.load).toBeDefined());
  act(() => { mockMap.listeners.load(); mockMap.listeners.idle(); });
  expect(screen.getByRole("button", { name: "Use this place" })).toBeDisabled();
  expect(screen.getByText("Zoom in closer to the ground")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "My location" }));
  expect(mockMap.flownTo).toMatchObject({ center: [72.8, 21.2], zoom: 16 });
  mockMap.zoom = 16;
  act(() => { mockMap.listeners.idle(); });
  expect(screen.getByText("Vesu, Surat")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Use this place" }));
  expect(now).toEqual({ name: "Vesu, Surat", mapUrl: "https://www.google.com/maps/search/?api=1&query=21.141100,72.771200" });
});

test("no map: it says so, and Android's back button closes it", async () => {
  mockMap.broken = true;
  render(<Form />);
  fireEvent.click(screen.getByRole("button", { name: "Choose on map" }));
  expect(await screen.findByText(/The map can't be shown right now/)).toBeInTheDocument();
  const back = new Event("app:back", { cancelable: true });
  act(() => { window.dispatchEvent(back); });
  expect(back.defaultPrevented).toBe(true);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("searching on the map: only on a tap, never sends the form around it, and the name is kept", async () => {
  mockMap.broken = false;
  mockMap.listeners = {};
  mockMap.places = [];
  const search = jest.spyOn(MapLinkService, "search").mockResolvedValue({ places: [{ name: "CB Patel Sports Complex", detail: "Surat, Gujarat, India", town: "Surat", lat: 21.1411, lng: 72.7712, size: "ground" }] });
  const submit = jest.fn((event) => event.preventDefault());
  render(<form onSubmit={submit}><Form /></form>);
  fireEvent.click(screen.getByRole("button", { name: "Choose on map" }));
  await waitFor(() => expect(mockMap.listeners.load).toBeDefined());
  act(() => { mockMap.listeners.load(); });
  const field = screen.getByLabelText("Search any place");
  fireEvent.change(field, { target: { value: "cb patel" } });
  expect(search).not.toHaveBeenCalled();
  fireEvent.keyDown(field, { key: "Enter" });
  fireEvent.click(await screen.findByRole("button", { name: /CB Patel Sports Complex/ }));
  expect(search).toHaveBeenCalledTimes(1);
  expect(submit).not.toHaveBeenCalled();
  expect(mockMap.flownTo).toMatchObject({ center: [72.7712, 21.1411], zoom: 16.5 });
  mockMap.zoom = 16.5;
  act(() => { mockMap.listeners.idle(); });
  fireEvent.click(screen.getByRole("button", { name: "Use this place" }));
  expect(now.name).toBe("CB Patel Sports Complex, Surat");
});

test("a ground the map doesn't know: its area keeps the typed name, and a Google Maps link can be pasted", async () => {
  mockMap.listeners = {};
  const asked = "Hari Om turf mota varachha, surat";
  jest.spyOn(MapLinkService, "search").mockResolvedValue({ partial: "varachha surat", places: [{ name: "Varachha Road", detail: "Gujarat, India", town: "", lat: 21.1411, lng: 72.7712, size: "area" }] });
  render(<Form />);
  const search = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Choose on map" }));
    await waitFor(() => expect(mockMap.listeners.load).toBeDefined());
    act(() => { mockMap.listeners.load(); });
    fireEvent.change(screen.getByLabelText("Search any place"), { target: { value: asked } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText(/isn't on our map. Choose its area/)).toBeInTheDocument();
  };
  await search();
  expect(screen.getByRole("link", { name: /Find it on Google Maps/ })).toHaveAttribute("href", expect.stringContaining(encodeURIComponent(asked)));
  fireEvent.click(screen.getByRole("button", { name: /Varachha Road/ }));
  mockMap.zoom = 16;
  act(() => { mockMap.listeners.idle(); });
  fireEvent.click(screen.getByRole("button", { name: "Use this place" }));
  expect(now.name).toBe(asked);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  mockMap.listeners = {};
  fireEvent.click(screen.getByRole("button", { name: "Remove exact place" }));
  await search();
  fireEvent.change(screen.getByLabelText("Search any place"), { target: { value: FULL } });
  expect(now).toEqual({ name: asked, mapUrl: FULL });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
