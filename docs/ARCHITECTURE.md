# Architecture

How the site is put together at runtime, how live data flows, and the conventions the code follows. For editing content, see [CONTENT.md](CONTENT.md).

## System context

```mermaid
flowchart LR
    B[Browser] -- static files --> V[Vercel CDN]
    B -- GET /api/rewards every 30 s --> F[Vercel Function<br/>api/rewards.js]
    F -- GET /api/rewards?mint=... --> U[Launchpad rewards API<br/>stonkfun.xyz]
    B -. fonts .-> G[Google Fonts]
```

Live data only reaches the browser through the same-origin function. The only third-party origin the page loads from is Google Fonts; three.js is self-hosted.

## Script loading order

| Order | Script | How it loads | Notes |
| --- | --- | --- | --- |
| 1 | `script.js` | Classic script at the end of `<body>` | Runs first. Sets `window.__bitcatPreloaded` and dispatches `bitcat:preloaded`. |
| 2 | `vendor/three/three-0.160.0.min.js` | `defer` | Exposes the global `THREE`. Logs a deprecation warning for the global build; harmless. |
| 3 | `intro.js` | `defer` | Waits for `bitcat:preloaded` (or reads the flag if it already fired), then starts the intro. |

`intro.js` and three.js are declared before `script.js` in the markup, but `defer` makes them run after the document is parsed, so `script.js` always runs first. The flag plus event pair keeps the intro correct if that order ever changes.

## Intro (`intro.js`)

The intro plays once per browser session, over a fixed overlay.

| Time | Desktop | Mobile (900 px wide or less) |
| --- | --- | --- |
| 0 to 2.3 s | Block 322,917 spins and shakes, camera dollies in. | Same. |
| 2.3 s | Block explodes into fragments; caption reads "BLOCK CONFIRMED". | Same. |
| 2.3 to 4.8 s | ASCII warp tunnel on a 2D canvas, ending in a white flash. | Same. |
| 4.8 s | Overlay fades out. | The cat video gate appears and the render loop stops. |
| 5.7 s or tap | Renderer and geometry are disposed. | Disposed when the visitor taps ENTER. |

Skip conditions, checked in `shouldPlay()`:

- `prefers-reduced-motion: reduce` is set.
- WebGL is unavailable or `THREE` failed to load.
- The session has already seen it (`sessionStorage.bitcatIntroSeen`). `?replayIntro` clears that key.

Any exception during the intro hides the overlay, so a failure never blocks the page. The skip button is removed from the DOM on mobile, where ENTER is the only way through. Without JavaScript, a `<noscript>` style hides the overlay.

The warp tunnel renders to a fixed 84 x 36 character grid and is stretched by CSS, so its cost per frame does not grow with screen resolution. Glow is faked with additive-blended planes carrying blurred canvas textures instead of a post-processing pass.

## Rewards data flow

1. `script.js` calls `GET /api/rewards` with `cache: 'no-store'` on load and every 30 seconds.
2. While `MINT` is empty (before launch), `api/rewards.js` answers `200 { "live": false }` without calling the upstream. The page then shows its pre-launch notice and stops polling.
3. Once `MINT` is set, `api/rewards.js` fetches `https://www.stonkfun.xyz/api/rewards?mint=<MINT>` and returns the JSON unchanged with `Cache-Control: public, max-age=20`.
4. The front end formats values with `Intl.NumberFormat('en-US')` and sets `data-state` on the rewards card: `ready`, `prelaunch` or `error`.

### Response contract

The proxy passes the upstream body through unchanged. Fields the front end reads:

| Field | Type | Used for |
| --- | --- | --- |
| `distributedUsd` | number | Total paid to holders, in USD. |
| `distributedTokens` | number | Total paid in the reward asset (8 decimals for WBTC). |
| `quoteSymbol` | string | Reward asset label. Defaults to `WBTC` when missing. |
| `pendingUsd` | number | Value accumulated for the next distribution. |
| `minDistributionUsd` | number | Threshold that triggers a distribution; drives the progress bar. |
| `payoutCount` | number | Number of payouts sent. |
| `holderCount` | number | Holders on payroll; also shown in the buy section, whose holder line stays hidden until a count arrives. |
| `lastPayoutAt` | string (ISO 8601) | Rendered as relative time ("5m ago"). |

The upstream also returns fields the site does not use yet, including `minHoldingUsd` (the qualification threshold quoted in the rewards footnote), `transferTaxBps`, `operatingFeeBps`, `quotePriceUsd` and `pendingTokens`.

If the upstream renames or removes a field, the panel shows `NaN` rather than its error state. Treat the upstream shape as an external contract.

### Failure behavior

| Failure | Proxy response | What the visitor sees |
| --- | --- | --- |
| Before launch (`MINT` empty) | `200 { "live": false }` | Rewards card shows its pre-launch notice; the holder line stays hidden. |
| Upstream returns non-2xx | `502 { "error": "upstream_error" }` | Rewards card in its error state. |
| Network error or invalid JSON | `502 { "error": "fetch_failed" }` | Same as above. |
| Any failure, buy section | n/a | The holder line stays hidden: the page never shows a made-up count. |

### Caching

`max-age=20` only instructs browsers, and the client fetch uses `no-store`. Vercel's CDN caches function responses only when `s-maxage` (or `CDN-Cache-Control`) is present, which is why responses carry `X-Vercel-Cache: MISS`. Every poll from every open tab reaches the function and the upstream.

If traffic grows or the upstream starts rate-limiting, switch the header to:

```js
res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=40');
```

## Front-end modules (`script.js`)

Each block looks up its own elements and returns early when they are missing.

| Block | Elements | Behavior |
| --- | --- | --- |
| Matrix rain | `#matrixRain` | Full-viewport canvas redrawn about 18 times per second; pauses while the tab is hidden; a single static frame under reduced motion. |
| Mobile nav | `#navBurger`, `.nav` | Toggles `nav--open`; closes on link click. |
| Copy buttons | `#copyBtn`/`#caValue`, `#txCopyBtn`/`#txValue` | Clipboard API; needs HTTPS or localhost. A missing button is skipped, which is the pre-launch state of `#copyBtn`. |
| Live rewards | `#rewardsCard`, `#liveHolderCount` | Polls `/api/rewards` and stops after a pre-launch answer; see above. |
| Sticky CTA | `#stickyCta` | Visible after the hero scrolls away and hidden again once the footer enters the viewport. |
| ASCII cat typist | `#catTypist` | Up to 3 cats at a time typed into empty space inside non-hero sections. Placement tests every visible content element, other cats (260 px gap) and section boundaries. Disabled under reduced motion. |
| Scroll reveal | `.reveal` | `IntersectionObserver` adds `reveal--visible` once per section. |

## Styling conventions

- **Design tokens** live in `:root` in `styles.css`: the ink and panel scale, cyan accents, font stacks, radii and border width.
- **Class naming** follows BEM: `block__element--modifier`. State classes use an `is-` prefix.
- **JavaScript hooks** use `id` attributes; styling uses classes.
- The ambient cat typist treats any element whose class contains `card` as a solid obstacle. Keep `card` in the class name of new card-like containers.

## Accessibility

- Reduced motion disables the intro, the cat typist, scroll reveal and matrix animation.
- Background effects (`#matrixRain`, `.crt-overlay`, `#catTypist`, hero video) carry `aria-hidden="true"`.
- The seal glyph has an `aria-label`; gallery ASCII art is plain text and can be selected and copied by design.
- Gap: the Doorstep card images and the buy banner have empty `alt` text although they carry meaning.

## Security

- No secrets, keys or environment variables exist in the codebase.
- The proxy has no user-controlled input; the upstream URL is a constant.
- **three.js is self-hosted** (`vendor/three/`), so no third-party script runs on the page. The file is the unmodified `build/three.min.js` from the npm package `three@0.160.0`, verified against the registry's published sha512 integrity hash. Upgrade it the same way: take the file from the npm tarball, check the hash, and give it a new versioned name.
- No security headers (Content Security Policy, `X-Frame-Options`) are configured.

## Known limitations

| Limitation | Impact | Suggested fix |
| --- | --- | --- |
| Most sections need JavaScript. `.reveal` sections start at `opacity: 0`. | Without JavaScript, only the hero is visible. | Extend the existing `<noscript>` style to show `.reveal`. |
| `catlogo.png` is 4320 x 4320. It is used as the share image, the footer logo and the intro cube face. | Decoding it takes about 75 MB of memory, noticeable on low-end phones. | Keep it for `og:image`; use a 512 px copy for the footer and the intro. |
| `meow.mp4` is referenced four times with `preload="auto"` (hero and intro gate, each with a blurred glow copy). | One download, but up to four simultaneous video decoders. | Build the glow from a single video, and use `preload="none"` for the gate on desktop. |
| Timeline logos are split between `assets/Timeline cats/` (a path with a space) and the assets root. | Fragile in tooling and when shared as URLs. | Move them all to `assets/timeline/` in a dedicated change. |
| The ASCII cat typist fetches 14 text files on every visit. | 14 small requests. | Bundle them into one JSON file. |
| `<meta http-equiv="Cache-Control">` tags. | Modern browsers ignore them for HTTP caching. | Rely on `?v=` cache busting (already in place) or set headers in `vercel.json`. |
| No edge caching on `/api/rewards`, and the upstream response is not validated. | Upstream load scales with open tabs; a contract change shows `NaN`. | See [Caching](#caching); check required fields before rendering. |
