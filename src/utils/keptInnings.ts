// The finished innings of a Test match (`test.first`) are by far the biggest
// part of a live update and don't change any more, so they aren't sent with
// every ball: once the other side has them, updates carry only their id
// (`firstId`). Anyone who doesn't have them gets everything. The server's
// side is in its utils/keptInnings.ts.
import type { ScoreStateWirePayload } from "./scoreStateWire";
import type { TestHalf } from "./testMatch";

type Payload = Pick<ScoreStateWirePayload, "test"> & { firstId?: string };

const ids = new WeakMap<TestHalf, string>();

/** Made from the content: the same innings always get the same id. */
export const idOfInnings = (first: TestHalf): string => {
  const known = ids.get(first);
  if (known) return known;
  const text = JSON.stringify(first);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  const id = `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}-${text.length.toString(36)}`;
  ids.set(first, id);
  return id;
};

/** What the scorer sends: `full`, and `short` without the finished innings (the same thing when there are none). */
export const splitInnings = <T extends Payload>(payload: T): { id: string; full: T; short: T } => {
  if (!payload.test?.first) return { id: "", full: payload, short: payload };
  const { first, ...test } = payload.test;
  const id = idOfInnings(first);
  return { id, full: { ...payload, firstId: id }, short: { ...payload, test, firstId: id } };
};

/** A viewer's memory of the finished innings. */
export const createInningsKeeper = () => {
  let kept: { id: string; first: TestHalf } | null = null;
  return {
    /** The full update, or null when it is about innings we never got: join again to get everything. */
    fill: <T extends Payload>(payload: T): T | null => {
      const { firstId: id, test } = payload;
      if (!id || !test) return payload;
      if (test.first) {
        kept = { id, first: test.first };
        return payload;
      }
      return kept?.id === id ? { ...payload, test: { ...test, first: kept.first } } : null;
    },
  };
};
