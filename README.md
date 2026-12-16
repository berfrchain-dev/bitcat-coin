# $BITCAT

Marketing site for **$BITCAT**, a Solana meme token paired with Bitcoin on its launchpad, whose trading fees are distributed to holders in WBTC.
The site tells the project's lore, shows a pre-launch notice where the contract address will go, and displays live reward statistics.

**Production:** https://bitcatsol.com/ (redirects to `https://www.bitcatsol.com/`)

---

## Contents

- [Overview](#overview)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Rewards API](#rewards-api)
- [Deployment](#deployment)
- [Documentation](#documentation)
- [Legal](#legal)

## Overview

A single-page static site with one serverless endpoint:

| Layer | What it does |
| --- | --- |
| `index.html` | All page content and section markup. |
| `styles.css` | Design tokens, layout and responsive rules (terminal and ASCII art direction). |
| `intro.js` | Once-per-session three.js intro: a mined block that explodes into an ASCII warp tunnel. |
| `script.js` | Matrix rain background, ambient ASCII cats, copy buttons, live rewards polling, sticky call to action, scroll reveal. |
| `api/rewards.js` | Same-origin proxy for the launchpad's rewards API. |

There is no build step and no package manager. The only third-party library is three.js, vendored in `vendor/three/` and served from the site's own origin.

## Tech stack

- **HTML5, CSS3, vanilla JavaScript (ES2020)**, served as static files.
- **three.js 0.160.0** (global build, self-hosted) for the intro, with WebGL feature detection and a silent fallback.
- **Vercel Serverless Functions** (Node.js 18 or later, for the global `fetch`) for `/api/rewards`.
- **Google Fonts**: Press Start 2P (display), VT323 (body), Space Mono (code and canvas text).

## Repository layout

```text
.
├── api/
│   └── rewards.js                Serverless proxy: GET /api/rewards
├── assets/
│   ├── ascii/                    ASCII cats typed into empty page space (cat1.txt to cat14.txt)
│   ├── cats/                     Stonkfun and buy section banners (WebP)
│   ├── doorstep/                 Doorstep card artwork (WebP)
│   ├── Timeline cats/            Logos for the "Who Was First?" timeline (plus a few at the assets root)
│   ├── catlogo.png               Logo; also the social share image and the intro cube face
│   ├── favicon.png, logo.png     Favicon and nav logo
│   └── meow.mp4                  Hero and mobile intro gate video
├── vendor/
│   └── three/                    three.js 0.160.0 global build and its MIT license
├── docs/
│   ├── ARCHITECTURE.md           Runtime design, data flow, modules, known limitations
│   ├── CONTENT.md                How to edit copy, gallery, timeline and publish the token address
│   ├── OPERATIONS.md             Deployment, cache busting, rollback and troubleshooting
│   └── LORE.md                   Brand lore, lexicon, voice and copy guardrails
├── index.html
├── intro.js
├── script.js
├── styles.css
├── CONTRIBUTING.md
└── README.md
```

## Getting started

### Prerequisites

- Node.js 18 or later.
- Optional: the [Vercel CLI](https://vercel.com/docs/cli), to run the serverless function locally.

### Run locally with the rewards API (recommended)

```bash
npx vercel dev
```

Serves the site and `/api/rewards` on `http://localhost:3000`. The first run asks you to link a Vercel project; the link is stored in `.vercel/`, which is git-ignored.

### Run the static site only

```bash
npx serve .
```

Without the function, the rewards panel shows its error state. The ambient ASCII cats need HTTP (they are fetched as text files), so opening `index.html` from disk skips them; the intro still works.

### Replay the intro

The intro plays once per browser session. Append `?replayIntro` to the URL to play it again.

## Configuration

The site has **no environment variables and no secrets**. Project constants are hard-coded:

| Constant | Location |
| --- | --- |
| Token mint (contract address) | `api/rewards.js` (`MINT`, used only by the rewards proxy). The page shows no address before launch. |
| Rewards upstream URL | `api/rewards.js` (`UPSTREAM`) |
| Minimum holding shown in the rewards footnote ("min $20") | `index.html`, `.rewards__footnote`; must match the API's `minHoldingUsd` |
| Trading page and X (Twitter) links | `index.html`, community section |
| Asset versions for cache busting (`?v=`) | `index.html`, the `<link>` and `<script>` tags |

Publishing the address at launch touches the hero chip and every launchpad link. See [docs/CONTENT.md](docs/CONTENT.md#publishing-the-token-address).

## Rewards API

`GET /api/rewards` returns the launchpad's reward statistics for the $BITCAT mint. Before launch, while `MINT` in `api/rewards.js` is empty, it returns `{ "live": false }` without calling the launchpad.

| Status | Body |
| --- | --- |
| `200` | `{ "live": false }` before launch. |
| `200` | Upstream JSON, passed through unchanged. |
| `502` | `{ "error": "upstream_error" }` when the upstream answers with a non-2xx status. |
| `502` | `{ "error": "fetch_failed" }` when the upstream cannot be reached or returns invalid JSON. |

The page polls the endpoint every 30 seconds and stops after a pre-launch answer. The full response contract is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#response-contract).

## Deployment

The repository is connected to Vercel:

- A push to `master` starts a production deployment.
- Every other branch and pull request gets a preview deployment.

Vercel builds a commit only when its author is a member of the Vercel team. Commits authored by the project address are blocked, so production is published with the Vercel CLI. See [docs/OPERATIONS.md](docs/OPERATIONS.md#deploying-with-the-cli).

No build command is configured. After changing `styles.css`, `script.js` or `intro.js`, bump its `?v=` number in `index.html` (see [docs/OPERATIONS.md](docs/OPERATIONS.md#cache-busting)).

## Documentation

| Document | Audience |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Engineers changing behavior or the API. |
| [docs/CONTENT.md](docs/CONTENT.md) | Anyone updating copy, images or links. |
| [docs/OPERATIONS.md](docs/OPERATIONS.md) | Whoever deploys, rolls back or handles incidents. |
| [docs/LORE.md](docs/LORE.md) | Anyone writing copy, posts or new sections. |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Everyone opening a pull request. |

## Legal

- $BITCAT is a meme token. Rewards depend on trading volume and are not guaranteed. Nothing on the site is investment advice.
- Logos of other tokens in the "Who Was First?" timeline belong to their respective projects and are shown for commentary.
- No open-source license is granted. All rights reserved.
