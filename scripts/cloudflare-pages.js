// Prepares build/ for Cloudflare Pages. Runs after prerender.js and does
// nothing on any other host (Cloudflare sets CF_PAGES=1 while it builds), so
// Vercel and the iPhone / Android builds are not affected.
//
// Why it is needed: vercel.json isn't read by Cloudflare, and the catch-all
// "/* /200.html 200" in public/_redirects doesn't work there. Cloudflare
// follows _redirects even when a real file exists, so a catch-all would also
// replace the prerendered pages.
//
// The www / non-www redirect can't be done here: it is a Redirect Rule in the
// Cloudflare dashboard.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const BUILD_DIR = path.join(ROOT, "build");
const NOT_PAGES = new Set(["images", "static", "vendor", ".well-known"]);

// /about/index.html would be served as /about/ (with a redirect from /about).
// /about.html is served as /about, the address used in the sitemap.
const flattenPages = (dir = BUILD_DIR, route = "") => {
  const pages = [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    if (!entry.isDirectory()) return;
    if (!route && NOT_PAGES.has(entry.name)) return;
    const childDir = path.join(dir, entry.name);
    const childRoute = `${route}/${entry.name}`;
    pages.push(...flattenPages(childDir, childRoute));
    const index = path.join(childDir, "index.html");
    if (fs.existsSync(index)) {
      fs.renameSync(index, `${childDir}.html`);
      pages.push(childRoute);
    }
  });
  return pages;
};

// Every address in App.tsx that has no prerendered page gets the empty app
// page (200.html), so new routes are picked up by themselves.
const appPageRules = (prerendered) => {
  const app = fs.readFileSync(path.join(ROOT, "src", "App.tsx"), "utf8");
  const routes = Array.from(app.matchAll(/\bpath="(\/[^"]*)"/g), (m) => m[1]);
  const exact = new Set();
  const folders = new Set();
  routes.forEach((route) => {
    if (route === "/" || prerendered.includes(route)) return;
    const [first, ...rest] = route.slice(1).split("/");
    if (!rest.length) {
      exact.add(route);
    } else if (!prerendered.some((page) => page.startsWith(`/${first}/`))) {
      folders.add(`/${first}/*`);
    }
  });
  if (!exact.size || !folders.size) {
    throw new Error("No routes found in src/App.tsx: Cloudflare rules not written.");
  }
  return [...exact, ...folders].map((from) => `${from} /200 200`);
};

const HEADERS = `/*
  Content-Security-Policy: frame-ancestors 'self' https://games.playfantacy.com;
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
${["png", "jpg", "jpeg", "webp", "gif", "svg", "ico", "woff", "woff2", "ttf", "otf", "mp4"]
  .map(
    (ext) =>
      `/*.${ext}\n  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400`,
  )
  .join("\n")}
/vendor/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
/static/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
/manifest.json
  Cache-Control: public, max-age=86400
/.well-known/apple-app-site-association
  Content-Type: application/json
`;

const run = () => {
  if (process.env.CF_PAGES !== "1") return;
  const prerendered = flattenPages();
  const rules = appPageRules(prerendered);
  fs.writeFileSync(path.join(BUILD_DIR, "_redirects"), `${rules.join("\n")}\n`);
  fs.writeFileSync(path.join(BUILD_DIR, "_headers"), HEADERS);
  // Any other address: the app opens and shows its own "not found" page.
  fs.copyFileSync(
    path.join(BUILD_DIR, "200.html"),
    path.join(BUILD_DIR, "404.html"),
  );
  console.log(
    `Cloudflare Pages: ${prerendered.length} pages, ${rules.length} app rules.`,
  );
};

run();
