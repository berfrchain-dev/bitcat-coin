# Architecture

How the site is put together at runtime, how live data flows, and the conventions the code follows. For editing content, see [CONTENT.md](CONTENT.md).

## System context

```mermaid
flowchart LR
    B[Browser] -- static files --> V[Vercel CDN]
    B -- GET /api/rewards every 30 s --> F[Vercel Function<br/>api/rewards.js]
    F -- GET /api/rewards?mint=... --> U[Launchpad rewards API<br/>stonkfun.xyz]
    B -. three.js .-> C[unpkg CDN]
    B -. fonts .-> G[Google Fonts]
```

Live data only reaches the browser through the same-origin function. The two third-party origins are static: three.js for the intro and Google Fonts.

## Script loading order

| Order | Script | How it loads | Notes |
| --- | --- | --- | --- |
| 1 | `script.js` | Classic script at the end of `<body>` | Runs first. Sets `window.__bitcatPreloaded` and dispatches `bitcat:preloaded`. |
| 2 | `three.min.js` | `defer`, from unpkg | Exposes the global `THREE`. |
| 3 | `intro.js` | `defer` | Waits for `bitcat:preloaded` (or reads the flag if it already fired), then starts the intro. |

`intro.js` and `three.min.js` are declared before `script.js` in the markup, but `defer` makes them run after the document is parsed, so `script.js` always runs first. The flag plus event pair keeps the intro correct if that order ever changes.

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
- WebGL is unavailable or `THREE` failed to load (for example, the CDN is blocked).
- The session has already seen it (`sessionStorage.bitcatIntroSeen`). `?replayIntro` clears that key.

Any exception during the intro hides the overlay, so a failure never blocks the page. The skip button is removed from the DOM on mobile, where ENTER is the only way through. Without JavaScript, a `<noscript>` style hides the overlay.

The warp tunnel renders to a fixed 84 x 36 character grid and is stretched by CSS, so its cost per frame does not grow with screen resolution. Glow is faked with additive-blended planes carrying blurred canvas textures instead of a post-processing pass.

## Rewards data flow

1. `script.js` calls `GET /api/rewards` with `cache: 'no-store'` on load and every 30 seconds.
2. `api/rewards.js` fetches `https://www.stonkfun.xyz/api/rewards?mint=<MINT>` and returns the JSON unchanged with `Cache-Control: public, max-age=20`.
3. The front end formats values with `Intl.NumberFormat('en-US')` and sets `data-state="ready"` on the rewards card.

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
| `holderCount` | number | Holders on payroll; also shown in the buy section. |
| `lastPayoutAt` | string (ISO 8601) | Rendered as relative time ("5m ago"). |

The upstream also returns fields the site does not use yet, including `minHoldingUsd` (the qualification threshold quoted in the rewards footnote), `transferTaxBps`, `operatingFeeBps`, `quotePriceUsd` and `pendingTokens`.

If the upstream renames or removes a field, the panel shows `NaN` rather than its error state. Treat the upstream shape as an external contract.

### Failure behavior

| Failure | Proxy response | What the visitor sees |
| --- | --- | --- |
| Upstream returns non-2xx | `502 { "error": "upstream_error" }` | Rewards card in its error state. |
| Network error or invalid JSON | `502 { "error": "fetch_failed" }` | Same as above. |
| Any failure, buy section | n/a | Holder count falls back to the hard-coded `90+` in `script.js`. |

The `90+` fallback is a static number and is already well below the live count. Update it periodically.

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
| Copy buttons | `#copyBtn`/`#caValue`, `#txCopyBtn`/`#txValue` | Clipboard API; needs HTTPS or localhost. |
| Live rewards | `#rewardsCard`, `#liveHolderCount` | Polls `/api/rewards`; see above. |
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
- **three.js is loaded from unpkg without Subresource Integrity.** If that CDN is compromised, it can run arbitrary script on the site. Add an `integrity` attribute with the published hash, or self-host the file.
- No security headers (Content Security Policy, `X-Frame-Options`) are configured.

## Known limitations

| Limitation | Impact | Suggested fix |
| --- | --- | --- |
| Most sections need JavaScript. `.reveal` sections start at `opacity: 0`. | Without JavaScript, only the hero is visible. | Extend the existing `<noscript>` style to show `.reveal`. |
| Oversized artwork: `card2.png` is 3.7 MB at 2016 x 2114, `card3.jpg` 0.8 MB at 4032 x 4228, `catstonksession.png` 1 MB. | Several MB of avoidable download, mostly on mobile. | Export at 2x display size as WebP (typically under 150 KB each). |
| `meow.mp4` is referenced four times with `preload="auto"` (hero and intro gate, each with a blurred glow copy). | One download, but up to four simultaneous video decoders. | Build the glow from a single video, and use `preload="none"` for the gate on desktop. |
| About 16 MB of unused files, including `bannergato.png`, `cats/cute-dot-matrix-cat-icon.png`, `cats/vector-stencil-pixel-art-cat-white.png`, `cats/cat1.svg`, `cats/cat2.svg`, `cats/buybitcat.jpg`, `cats/submiturart.png`, `video hero session/`, `ASCII Cats Gallery/` (a copy of `ascii/`), and duplicates of the timeline logos. | Repository weight only; unused files are never downloaded by visitors. | Remove after confirming nothing external links to them. |
| Asset paths contain spaces (`THE DOORSTEP assets/`, `Timeline cats/`). | Fragile in tooling and when shared as URLs. | Rename to kebab-case in a dedicated change. |
| The ASCII cat typist fetches 14 text files on every visit. | 14 small requests. | Bundle them into one JSON file. |
| `<meta http-equiv="Cache-Control">` tags. | Modern browsers ignore them for HTTP caching. | Rely on `?v=` cache busting (already in place) or set headers in `vercel.json`. |
| No edge caching on `/api/rewards`, and the upstream response is not validated. | Upstream load scales with open tabs; a contract change shows `NaN`. | See [Caching](#caching); check required fields before rendering. |
