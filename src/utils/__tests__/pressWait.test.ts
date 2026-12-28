import { withPressWait } from "../pressWait";

const later = () => {
  let done!: (value?: unknown) => void;
  const answer = new Promise((resolve) => { done = resolve; });
  return { answer, done };
};
const flush = async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); };
const button = (html = "<button>Save</button>") => {
  document.body.innerHTML = html;
  return document.body.firstElementChild as HTMLElement;
};
const waits = (el: HTMLElement) => el.hasAttribute("data-waiting");

beforeEach(() => {
  jest.useFakeTimers();
  window.history.replaceState(null, "", "/tournaments/1");
});
afterEach(() => jest.useRealTimers());

test("the pressed button waits until the last answer, without a flicker in between", async () => {
  const el = button("<button><span>Save</span></button>");
  (el.firstElementChild as HTMLElement).click();
  const [one, two] = [later(), later()];
  const first = withPressWait("/tournaments/1", "PATCH", () => one.answer);
  expect(waits(el)).toBe(false);
  jest.advanceTimersByTime(200);
  expect(waits(el)).toBe(true);
  one.done("saved");
  expect(await first).toBe("saved");
  // The page is loaded again right after it: still the same wait.
  const second = withPressWait("/tournaments/1", "GET", () => two.answer);
  jest.advanceTimersByTime(5000);
  expect(waits(el)).toBe(true);
  two.done();
  await second;
  jest.advanceTimersByTime(200);
  expect(waits(el)).toBe(false);
  expect(el.hasAttribute("aria-busy")).toBe(false);
});

test("it stops waiting when the server says no, and the error is passed on", async () => {
  const el = button();
  el.click();
  let fail!: (e: Error) => void;
  const answer = withPressWait("/x", "DELETE", () => new Promise((_, reject) => { fail = reject; }));
  jest.advanceTimersByTime(200);
  expect(waits(el)).toBe(true);
  fail(new Error("no"));
  await expect(answer).rejects.toThrow("no");
  jest.advanceTimersByTime(200);
  expect(waits(el)).toBe(false);
});

test.each([
  ["quick answers", "<button>Save</button>", "/x", "POST", "/tournaments/1", 100],
  ["loading a page", "<button>Open</button>", "/x", "GET", "/tournaments/1", 300],
  ["links", "<a href='#x'>Open</a>", "/x", "POST", "/tournaments/1", 300],
  ["what the app sends by itself", "<button>Open</button>", "/stats", "POST", "/tournaments/1", 300],
  ["the scoring keypad", "<button>4</button>", "/matches", "POST", "/create-game", 300],
  ["its own spinner", "<button><i role='progressbar'></i></button>", "/x", "POST", "/tournaments/1", 300],
])("no spinner: %s", async (_name, html, path, method, page, ms) => {
  window.history.replaceState(null, "", page);
  const el = button(html);
  el.click();
  const { answer, done } = later();
  const work = withPressWait(path, method, () => answer);
  jest.advanceTimersByTime(ms);
  expect(waits(el)).toBe(false);
  done();
  await work;
  await flush();
  jest.advanceTimersByTime(300);
  expect(waits(el)).toBe(false);
});

test("a button that only loads something can ask for it, an old press can't", async () => {
  const el = button("<button data-loads>Try again</button>");
  el.click();
  jest.advanceTimersByTime(1000);
  void withPressWait("/x", "POST", () => new Promise(() => undefined));
  jest.advanceTimersByTime(300);
  expect(waits(el)).toBe(false);
  el.click();
  void withPressWait("/x", undefined, () => new Promise(() => undefined));
  jest.advanceTimersByTime(300);
  expect(waits(el)).toBe(true);
});
