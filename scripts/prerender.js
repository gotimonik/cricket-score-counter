const fs = require("fs/promises");
const http = require("http");
const path = require("path");
const { URL } = require("url");
const chromium = require("@sparticuz/chromium");
const puppeteer = require("puppeteer-core");
const { getGeneratedContentRoutes } = require("./content-routes");

const BUILD_DIR = path.resolve(__dirname, "..", "build");
const SPA_FALLBACK_FILE = path.join(BUILD_DIR, "200.html");

// Routes that are supposed to carry substantial, unique informational text
// (the pages AdSense/Google reviewers judge for "content value"). Each one is
// held to a minimum visible-word-count below, and the whole build FAILS if
// one comes out too thin instead of silently shipping a near-empty page.
const CONTENT_ROUTES = [
  "/",
  "/about",
  "/contact",
  "/cricket-scoring-guide",
  "/disclaimer",
  "/download-app",
  "/faq",
  "/how-it-works",
  "/premium",
  "/player-auction",
  "/stream-graphics",
  "/whats-new",
  "/privacy-policy",
  "/scorekeeping-tips",
  "/site-map",
  "/support",
  "/terms",
  "/delete-account",
  "/cricket-resources",
  "/cricket-rules-guide",
  "/cricket-match-formats",
  "/cricket-statistics-guide",
  // Was missing from this list entirely -- meaning this page (linked from
  // the footer of nearly every other page) has always served the bare,
  // unrendered app shell to anything that doesn't execute JS, instead of its
  // actual guide content.
  "/cricket-tournament-guide",
  // Learn articles, glossary and calculators -- read from the content data
  // files so every new article is prerendered automatically.
  ...getGeneratedContentRoutes(),
];

// App/utility screens (auth, live scoring setup, account pages). These are
// expected to be text-light by nature -- a thin render here is normal, not a
// bug -- so they're prerendered for correctness but never fail the build.
// Not /account: signed out it goes to /login, and that page was then saved as
// /account (see "ended up on" below).
const APP_ROUTES = [
  "/app-preferences",
  "/create-game",
  "/join-game",
  "/login",
  "/match-history",
  "/my-teams",
  "/reset-password",
  "/signup",
  "/tournaments",
  "/auction",
];

const ROUTES = [...CONTENT_ROUTES, ...APP_ROUTES];

// A content page rendering below this many visible words almost certainly
// means prerendering silently failed (chromium hiccup, a thrown error that
// got swallowed, a route that regressed to the bare app shell) rather than
// that the page is genuinely this short -- every content route in this app
// normally renders 150-2,800+ words.
const MIN_CONTENT_WORD_COUNT = 120;

// One retry per route before giving up, since a single-shot headless-chromium
// run in a CI build sandbox can be flaky for reasons unrelated to the app
// (a slow cold start, a transient timeout) -- this avoids failing the whole
// deploy over a fluke while still catching a real regression.
const MAX_ATTEMPTS_PER_ROUTE = 2;

const CONTENT_TYPES = {
  ".css": "text/css; charset=UTF-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=UTF-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "application/javascript; charset=UTF-8",
  ".json": "application/json; charset=UTF-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=UTF-8",
  ".webp": "image/webp",
  ".xml": "application/xml; charset=UTF-8",
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fileExists = async (filePath) => {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
};

const resolveBrowserLaunchOptions = async () => {
  if (process.platform === "linux") {
    return {
      executablePath: await chromium.executablePath(),
      args: [...chromium.args, "--no-sandbox", "--disable-setuid-sandbox"],
      defaultViewport: chromium.defaultViewport,
    };
  }

  const envExecutable =
    process.env.PUPPETEER_EXECUTABLE_PATH ||
    process.env.CHROME_PATH ||
    process.env.CHROMIUM_PATH;

  const localCandidates = [
    envExecutable,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ].filter(Boolean);

  for (const candidate of localCandidates) {
    if (await fileExists(candidate)) {
      return {
        executablePath: candidate,
        args: [],
        defaultViewport: { width: 1365, height: 768 },
      };
    }
  }

  throw new Error(
    "No Chrome found. Set PUPPETEER_EXECUTABLE_PATH."
  );
};

const resolveFilePath = async (requestPath) => {
  const normalizedPath = decodeURIComponent(requestPath.split("?")[0].split("#")[0] || "/");
  const trimmedPath = normalizedPath.replace(/^\/+/, "");
  const candidatePaths = [];

  if (!trimmedPath) {
    candidatePaths.push(path.join(BUILD_DIR, "index.html"));
  } else {
    const hasExtension = path.extname(trimmedPath) !== "";
    if (hasExtension) {
      candidatePaths.push(path.join(BUILD_DIR, trimmedPath));
    } else {
      candidatePaths.push(path.join(BUILD_DIR, trimmedPath, "index.html"));
    }
  }

  candidatePaths.push(SPA_FALLBACK_FILE);
  candidatePaths.push(path.join(BUILD_DIR, "index.html"));

  for (const candidate of candidatePaths) {
    try {
      const stat = await fs.stat(candidate);
      if (stat.isFile()) return candidate;
    } catch {}
  }

  return path.join(BUILD_DIR, "index.html");
};

const startStaticServer = async () => {
  const server = http.createServer(async (req, res) => {
    try {
      const requestUrl = new URL(req.url || "/", "http://127.0.0.1");
      const filePath = await resolveFilePath(requestUrl.pathname);
      const ext = path.extname(filePath).toLowerCase();
      const file = await fs.readFile(filePath);

      res.writeHead(200, {
        "Content-Type": CONTENT_TYPES[ext] || "application/octet-stream",
        "Cache-Control": "no-store",
      });

      res.end(file);
    } catch (error) {
      res.writeHead(500);
      res.end(`Server error: ${error.message}`);
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();

  return {
    server,
    origin: `http://127.0.0.1:${address.port}`,
  };
};

const writeRouteHtml = async (route, html) => {
  const outputDir =
    route === "/" ? BUILD_DIR : path.join(BUILD_DIR, route.replace(/^\/+/, ""));

  await fs.mkdir(outputDir, { recursive: true });

  const outputFile =
    route === "/"
      ? path.join(BUILD_DIR, "index.html")
      : path.join(outputDir, "index.html");

  const finalHtml = html.toLowerCase().startsWith("<!doctype html>")
    ? html
    : `<!DOCTYPE html>${html}`;

  await fs.writeFile(outputFile, finalHtml, "utf8");
};

const inlineRuntimeStyles = async (page) => {
  await page.evaluate(() => {
    const styleSheets = Array.from(document.styleSheets);
    const emotionStyleElements = Array.from(
      document.querySelectorAll('style[data-emotion]')
    );

    emotionStyleElements.forEach((styleElement) => {
      const matchingSheet = styleSheets.find((sheet) => {
        try {
          return sheet.ownerNode === styleElement;
        } catch {
          return false;
        }
      });

      if (!matchingSheet) {
        return;
      }

      try {
        const cssText = Array.from(matchingSheet.cssRules)
          .map((rule) => rule.cssText)
          .join("\n");

        if (cssText.trim()) {
          styleElement.textContent = cssText;
        }
      } catch {
        // Ignore sheets that cannot be serialized.
      }
    });
  });
};

// Makes the saved DOM hydratable. The page is saved from a CLIENT-rendered
// DOM (page.content()), which differs from what ReactDOMServer would emit in
// three ways that each make hydrateRoot fail with error #418 and then #423.
// When that happens React throws away the whole prerendered page and draws it
// again from scratch on every visit. That blank-then-redraw was the huge
// Cumulative Layout Shift (0.8+) Search Console reported on every URL.
//
// 1. <Suspense> boundaries (the lazy route wrapper in App.tsx) must be wrapped
//    in <!--$--> ... <!--/$--> comments, or hydration can't claim them.
// 2. React creates one text node per string/expression child, so JSX like
//    `(c) {year} Cricket Score Counter` is several adjacent text nodes, which
//    merge into one string when serialized. ReactDOMServer separates them with
//    an empty comment that hydration skips; do the same.
// 3. MUI buttons add their <span class="MuiTouchRipple-root"> only after
//    mount, so it isn't part of the first client render. Remove it; MUI adds
//    it back after hydration.
const prepareForHydration = async (page) => {
  await page.evaluate(() => {
    const root = document.getElementById("root");
    if (!root) return;

    root
      .querySelectorAll("span.MuiTouchRipple-root")
      .forEach((span) => span.remove());

    // React fiber tags (React 18).
    const HOST_ROOT = 3;
    const HOST_PORTAL = 4;
    const HOST_COMPONENT = 5;
    const HOST_TEXT = 6;
    const SUSPENSE = 13;
    const isHost = (f) => f.tag === HOST_COMPONENT || f.tag === HOST_TEXT;

    const containerKey = Object.keys(root).find((k) =>
      k.startsWith("__reactContainer$")
    );
    const hostRoot = containerKey ? root[containerKey] : null;
    if (hostRoot) {
      const boundaries = [];
      const stack = [hostRoot];
      while (stack.length) {
        const fiber = stack.pop();
        if (fiber.tag === SUSPENSE) boundaries.push(fiber);
        for (let c = fiber.child; c; c = c.sibling) stack.push(c);
      }

      // Top-level DOM nodes of a fiber's subtree (not descending into them).
      const hostNodesUnder = (fiber) => {
        const out = [];
        const visit = (first) => {
          for (let c = first; c; c = c.sibling) {
            if (isHost(c)) out.push(c.stateNode);
            else if (c.tag !== HOST_PORTAL) visit(c.child);
          }
        };
        visit(fiber.child);
        return out;
      };
      const firstHost = (fiber) => {
        if (isHost(fiber)) return fiber.stateNode;
        if (fiber.tag === HOST_PORTAL) return null;
        for (let c = fiber.child; c; c = c.sibling) {
          const found = firstHost(c);
          if (found) return found;
        }
        return null;
      };
      const hostParent = (fiber) => {
        for (let f = fiber.return; f; f = f.return) {
          if (f.tag === HOST_COMPONENT) return f.stateNode;
          if (f.tag === HOST_ROOT) return f.stateNode.containerInfo;
        }
        return null;
      };
      const nextHostAfter = (fiber) => {
        for (let f = fiber; f && !isHost(f) && f.tag !== HOST_ROOT; f = f.return) {
          for (let s = f.sibling; s; s = s.sibling) {
            const found = firstHost(s);
            if (found) return found;
          }
          if (f.return && (isHost(f.return) || f.return.tag === HOST_ROOT)) break;
        }
        return null;
      };

      boundaries.forEach((fiber) => {
        // A boundary still showing its fallback is marked for client render.
        const start = fiber.memoizedState === null ? "$" : "$!";
        const nodes = hostNodesUnder(fiber);
        if (nodes.length) {
          const first = nodes[0];
          const last = nodes[nodes.length - 1];
          first.parentNode.insertBefore(document.createComment(start), first);
          last.parentNode.insertBefore(document.createComment("/$"), last.nextSibling);
        } else {
          const parent = hostParent(fiber);
          if (!parent) return;
          const before = nextHostAfter(fiber);
          parent.insertBefore(document.createComment(start), before);
          parent.insertBefore(document.createComment("/$"), before);
        }
      });
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) textNodes.push(node);
    textNodes.forEach((textNode) => {
      const next = textNode.nextSibling;
      if (next && next.nodeType === Node.TEXT_NODE) {
        textNode.parentNode.insertBefore(document.createComment(" "), next);
      }
    });
  });
};

// Cloudflare hides email addresses: it rewrites them in every page it sends
// ("Email Address Obfuscation", on by default). The page is then not the one
// React expects, so it was thrown away and drawn again on each visit (errors
// #425, #418, #422) on every page with an address on it, Home too. Between
// these two comments Cloudflare leaves addresses alone.
// https://developers.cloudflare.com/waf/tools/scrape-shield/email-address-obfuscation/
const withPlainEmails = (html) =>
  html
    .replace(/<body([^>]*)>/i, "<body$1><!--email_off-->")
    .replace(/<\/body>(?![\s\S]*<\/body>)/i, "<!--/email_off--></body>");

// Renders one route once and reports what happened, instead of swallowing
// the failure -- the caller decides whether to retry and whether a failure
// here is allowed to fail the build.
const attemptRenderRoute = async (browser, origin, route) => {
  const page = await browser.newPage();
  const pageErrors = [];

  page.on("console", (msg) => {
    console.log(`📦 [${route}]`, msg.text());
  });

  page.on("pageerror", (error) => {
    console.error(`❌ [${route}] PAGE ERROR:`, error.stack || error.message || error);
    pageErrors.push(error.message);
  });

  page.on("response", async (response) => {
    const responseUrl = response.url();
    const contentType = response.headers()["content-type"] || "";
    if (responseUrl.includes(".js") && contentType.includes("text/html")) {
      console.warn(`⚠️ [${route}] JS request returned HTML: ${responseUrl}`);
    }
  });

  await page.setUserAgent("ReactSnap");
  await page.setRequestInterception(true);

  page.on("request", (request) => {
    const url = request.url();
    const requestUrl = new URL(url);
    if (
      url.startsWith(origin) ||
      url.startsWith("data:") ||
      url.startsWith("blob:")
    ) {
      request.continue().catch(() => {});
    } else if (
      request.resourceType() === "script" ||
      url.includes("googletagmanager.com") ||
      url.includes("googlesyndication.com") ||
      url.includes("google-analytics.com")
    ) {
      request
        .respond({
          status: 200,
          contentType: "application/javascript; charset=UTF-8",
          body: "",
        })
        .catch(() => {});
    } else if (request.resourceType() === "document") {
      request
        .respond({
          status: 204,
          contentType: "text/html; charset=UTF-8",
          body: "",
        })
        .catch(() => {});
    } else if (["fetch", "xhr"].includes(request.resourceType())) {
      // Our server: no answer, so the page is saved while it is loading. That
      // is how it starts in a visitor's browser too. Refusing the request
      // saved pages with "couldn't be loaded" on them, for visitors and for
      // Google, and React then drew the whole page again.
    } else {
      request.abort().catch(() => {});
    }
  });

  try {
    const response = await page.goto(`${origin}${route}`, {
      waitUntil: "domcontentloaded", // ✅ safer
      timeout: 120000,
    });

    if (!response || !response.ok()) {
      return { ok: false, reason: `HTTP response not ok for ${route}` };
    }

    await page.waitForSelector("#root", { timeout: 30000 });

    await page.waitForFunction(() => {
      const root = document.querySelector("#root");
      return root && root.childElementCount > 0;
    });

    await delay(500);

    // A page that sends people elsewhere would be saved as that other page.
    const endedUpOn = await page.evaluate(() => window.location.pathname);
    if (endedUpOn !== route) {
      return { ok: false, reason: `ended up on ${endedUpOn}` };
    }

    await inlineRuntimeStyles(page);

    if (pageErrors.length > 0) {
      return { ok: false, reason: `Page errors: ${pageErrors.join("; ")}` };
    }

    // Visible-text word count as the browser actually shows it (innerText
    // respects rendering, so the <noscript> fallback and hidden elements
    // don't inflate this) -- this is what tells us whether the route
    // genuinely rendered its content or quietly fell back to a bare shell.
    const wordCount = await page.evaluate(() => {
      const text = document.body.innerText || "";
      return text.trim().split(/\s+/).filter(Boolean).length;
    });

    await prepareForHydration(page);
    const html = withPlainEmails(await page.content());
    await writeRouteHtml(route, html);

    return { ok: true, wordCount };
  } catch (err) {
    return { ok: false, reason: err.message };
  } finally {
    await page.close();
  }
};

const prerender = async () => {
  const spaShellHtml = await fs.readFile(path.join(BUILD_DIR, "index.html"), "utf8");
  await fs.writeFile(SPA_FALLBACK_FILE, spaShellHtml, "utf8");

  const { server, origin } = await startStaticServer();
  const launchOptions = await resolveBrowserLaunchOptions();

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: launchOptions.executablePath,
    args: launchOptions.args,
    defaultViewport: launchOptions.defaultViewport,
  });

  // Routes that end up too thin (or fail outright) to ship as "content"
  // pages -- collected across the whole run so one bad route doesn't get
  // silently skipped while the rest of the build sails through.
  const contentFailures = [];

  try {
    for (const route of ROUTES) {
      console.log(`\n🔵 Rendering: ${route}`);
      const isContentRoute = CONTENT_ROUTES.includes(route);
      let result = { ok: false, reason: "not attempted" };

      for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_ROUTE; attempt += 1) {
        result = await attemptRenderRoute(browser, origin, route);

        if (result.ok && isContentRoute && result.wordCount < MIN_CONTENT_WORD_COUNT) {
          result = {
            ok: false,
            reason: `only ${result.wordCount} visible words (minimum ${MIN_CONTENT_WORD_COUNT} for a content route)`,
          };
        }

        if (result.ok) break;

        if (attempt < MAX_ATTEMPTS_PER_ROUTE) {
          console.warn(`⚠️ [${route}] attempt ${attempt} failed (${result.reason}); retrying…`);
        }
      }

      if (result.ok) {
        console.log(
          `✅ prerendered ${route}${
            result.wordCount !== undefined ? ` (${result.wordCount} words)` : ""
          }`,
        );
      } else if (isContentRoute) {
        console.error(`🔥 Content route failed after ${MAX_ATTEMPTS_PER_ROUTE} attempt(s): ${route} -- ${result.reason}`);
        contentFailures.push({ route, reason: result.reason });
      } else {
        // App/utility routes are allowed to render thin or even fail here --
        // the SPA fallback (200.html) still serves them client-side.
        console.warn(`⚠️ App route did not prerender (non-fatal): ${route} -- ${result.reason}`);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (contentFailures.length > 0) {
    console.error(
      `\n❌ ${contentFailures.length} content route(s) failed to prerender with enough visible text:`,
    );
    contentFailures.forEach(({ route, reason }) =>
      console.error(`   - ${route}: ${reason}`),
    );
    console.error(
      "\nFailing the build instead of shipping thin/blank content pages -- these are exactly the pages an AdSense/SEO reviewer judges the site by.",
    );
    process.exitCode = 1;
  }
};

prerender().catch((error) => {
  console.error("❌ Prerender failed:", error);
  process.exitCode = 1;
});
