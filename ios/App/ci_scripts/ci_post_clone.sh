#!/bin/bash
# Xcode Cloud runs this right after cloning the repo.
#
# The iOS project depends on files that are NOT in git:
#   - ios/App/Pods/...            (CocoaPods; "Pods-App.release.xcconfig" error)
#   - ios/App/App/public/...      (the built web app)
#   - ios/App/App/capacitor.config.json / config.xml
# so we build the web app and run `npx cap sync ios`, which copies the web
# build into the iOS project and runs `pod install`.
#
# If this fails, open the build's Logs > "Run ci_post_clone.sh script": the
# last "==>" line shows which step stopped.
set -eo pipefail

export HOMEBREW_NO_AUTO_UPDATE=1
export HOMEBREW_NO_INSTALL_CLEANUP=1
export HOMEBREW_NO_ENV_HINTS=1

fail() {
  echo "" >&2
  echo "error: $*" >&2
  exit 1
}

cd "${CI_PRIMARY_REPOSITORY_PATH:?CI_PRIMARY_REPOSITORY_PATH is not set}"

# --- 1. Build settings (checked first: fails in seconds, with a clear reason)
echo "==> [1/5] Writing .env.production from Xcode Cloud environment variables"
# Values are NOT stored in git. Add each REACT_APP_* value in App Store
# Connect > Xcode Cloud > Manage Workflows > (workflow) > Environment >
# Environment Variables.
env | grep '^REACT_APP_' | sort > .env.production || true
count=$(wc -l < .env.production | tr -d ' ')
echo "Found ${count} REACT_APP_* variable(s): $(cut -d= -f1 .env.production | tr '\n' ' ')"
for required in REACT_APP_API_URL REACT_APP_WEBSOCKET_API_URL; do
  grep -q "^${required}=" .env.production || fail "${required} is not set. Add the REACT_APP_* variables in the Xcode Cloud workflow (Environment > Environment Variables), then rebuild."
done

# --- 2. Tools
echo "==> [2/5] Node.js"
# True only when node really starts and is new enough. (On 2026-12-29 Homebrew
# installed node@22 without an error, but the program did not start.)
node_ok() {
  local major
  major=$(node -v 2>/dev/null | sed -nE 's/^v([0-9]+).*/\1/p')
  [ -n "${major}" ] && [ "${major}" -ge 18 ]
}

# The official build from nodejs.org needs no other libraries, so it doesn't
# break when Homebrew packages change. Newest 22.x, matches local development.
install_official_node() {
  local base="https://nodejs.org/dist/latest-v22.x" arch dir line file
  case "$(uname -m)" in
    arm64) arch="arm64" ;;
    *) arch="x64" ;;
  esac
  dir=$(mktemp -d "${TMPDIR:-/tmp}/node.XXXXXX") || return 1
  curl -fsSL --retry 3 --connect-timeout 20 "${base}/SHASUMS256.txt" -o "${dir}/sums.txt" || return 1
  line=$(grep "darwin-${arch}\.tar\.gz\$" "${dir}/sums.txt") || return 1
  file="${line##* }"
  echo "Downloading ${file} from nodejs.org"
  curl -fsSL --retry 3 --connect-timeout 20 "${base}/${file}" -o "${dir}/${file}" || return 1
  (cd "${dir}" && echo "${line}" | shasum -a 256 -c - && tar -xzf "${file}") || return 1
  export PATH="${dir}/${file%.tar.gz}/bin:${PATH}"
}

if ! node_ok; then
  install_official_node || echo "warning: could not get Node.js from nodejs.org"
fi
if ! node_ok; then
  echo "No working Node.js yet, trying Homebrew. node says:"
  node -v || true
  for formula in node@22 node@24 node; do
    echo "Trying Homebrew formula ${formula}"
    brew install "${formula}" || continue
    # Versioned formulas are keg-only: put them on PATH explicitly.
    export PATH="$(brew --prefix "${formula}")/bin:${PATH}"
    node_ok && break
    echo "warning: ${formula} was installed but does not start:"
    node -v || true
  done
fi
node_ok || fail "could not get a working Node.js 18 or newer (tried nodejs.org and Homebrew; the reason is in the lines above)"
echo "node $(node -v), npm $(npm -v)"

echo "==> [3/5] CocoaPods"
if ! command -v pod >/dev/null 2>&1; then
  brew install cocoapods || fail "could not install CocoaPods with Homebrew"
fi
echo "pod $(pod --version)"

# --- 3. Web app
echo "==> [4/5] npm install + web build"
npm ci --legacy-peer-deps --no-audit --no-fund || fail "npm ci failed (is package-lock.json committed and in sync with package.json?)"
# react-scripts directly (not `npm run build`): the postbuild prerender step
# needs a desktop Chrome, which is only useful for the website, not the app.
CI=false GENERATE_SOURCEMAP=false npx react-scripts build || fail "web build (react-scripts build) failed"

# --- 4. Into the iOS project
echo "==> [5/5] npx cap sync ios (copies web build + pod install)"
npx cap sync ios || fail "npx cap sync ios / pod install failed"

echo "==> Done"
