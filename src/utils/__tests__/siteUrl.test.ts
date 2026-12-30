import { siteUrlFor } from "../constant";

const at = (origin: string) => ({ origin, hostname: new URL(origin).hostname });

test("on this computer links open the app that is running, everywhere else the real site", () => {
  expect(siteUrlFor("http://localhost:8080", at("http://localhost:3000"), true)).toBe("http://localhost:3000");
  expect(siteUrlFor("https://www.cricket-score-counter.com", at("http://localhost:3000"), true)).toBe("https://www.cricket-score-counter.com");
  expect(siteUrlFor("http://localhost:8080", at("http://localhost:3000"), false)).toBe("http://localhost:8080");
  expect(siteUrlFor("https://www.cricket-score-counter.com", at("https://staging.example.com"), true)).toBe("https://www.cricket-score-counter.com");
});
