// Fetches the 3D code for one ground: Ahmedabad has a model of its own, the
// others are built from their details in content/grounds.ts.
import type { CricketGround } from "../../content/grounds";
import type { StadiumParts } from "./stadiumParts";

const OWN_MODEL = "narendra-modi-stadium";

/** `phone`: with less in it. `players`: false leaves the field empty. */
export type StadiumBuilder = (phone: boolean, players?: boolean) => StadiumParts;

export const loadStadium = (ground: CricketGround): Promise<StadiumBuilder> =>
  ground.slug === OWN_MODEL
    ? import("./stadiumModel").then((m) => m.buildStadium)
    : import("./groundModel").then((m) => (phone: boolean, players = true) => m.buildGround(ground, phone, players));
