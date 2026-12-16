# Content guide

How to change copy, images and links without breaking layout or behavior. All content lives in `index.html`. Copy follows the voice and lexicon in [LORE.md](LORE.md); read its guardrails before writing anything about rewards.

## General rules

- **Stay in voice.** Use the lexicon (staff, doorstep, the drop, the box). Never promise yields, percentages or projections; describe the mechanic, not the outcome.
- **Every meaningful image needs `alt` text.** Purely decorative graphics get `alt=""` plus `aria-hidden="true"`.
- **External links** use `target="_blank" rel="noopener noreferrer"`.
- **Keep files small.** Export artwork as WebP at twice its largest display width (1200 to 1800 px is plenty) and aim for under 150 KB; use PNG only for small logos.
- **Strip metadata before committing.** Design tools (Canva, Photoshop) embed account names and IDs in exported files. See [CONTRIBUTING.md](../CONTRIBUTING.md#privacy-and-secrets).
- Element `id`s are JavaScript hooks. Renaming one requires the matching change in `script.js` or `intro.js`.
- After editing `styles.css`, `script.js` or `intro.js`, bump the file's `?v=` number in `index.html`.

## Section map

| Section | Anchor | Notes |
| --- | --- | --- |
| Hero | `#top` | Title, mantra (hidden on mobile), calls to action, contract address chip (a pre-launch notice until launch). |
| The Seal | `#lore` | Proof cards, Bitcoin transaction hash, the sealed ASCII cat. |
| The Nine Laws | `#laws` | Ordered list; law IX stays redacted. |
| The Doorstep | `#how` | Three illustrated cards explaining rewards. |
| Stonkfun | `#stonkfun` | Launchpad pitch and the "why bullish" list. |
| Live Drops | `#rewards` | Filled by JavaScript; only labels and the footnote are editable here. |
| Who Was First? | `#wwf` | Timeline of cat tokens (a horizontal swipe row on mobile). |
| ASCII Cat Gallery | `#gallery` | Specimen cards plus the submission call. |
| Buy | `#community` | Banner, live holder count, buy and social buttons. |
| FAQ | `#faq` | Question and answer pairs. |

Buy buttons appear in four places: the nav (desktop and mobile menu), the hero and the sticky mobile button. They all point to `#community`.

## Recipes

### Gallery specimen

Add a card inside `.gallery__grid` and update the count in the section eyebrow ("16 specimens"):

```html
<div class="gallery__card">
  <pre class="gallery__ascii"> /\_/\
( o.o )
 &gt; ^ &lt;</pre>
  <span class="gallery__label">Specimen 17</span>
</div>
```

Inside `<pre>`, whitespace is significant and `<`, `>` and `&` must be escaped as `&lt;`, `&gt;` and `&amp;`. Keep lines under about 40 characters so the card does not scroll horizontally.

### Ambient ASCII cats

The cats typed into empty page space come from `assets/ascii/cat1.txt` to `cat14.txt`. To add one, save `cat15.txt` in that folder and raise the `length: 14` in the `files` list of `catTypist()` in `script.js`. Small cats (under about 12 lines) find room far more often.

### Timeline entry

Add an item inside `.wwf__timeline`, in chronological order. Use `wwf__item--featured` only for $BITCAT entries.

```html
<div class="wwf__item">
  <span class="wwf__year">2026</span>
  <span class="wwf__badge"><img src="assets/Timeline cats/<logo>.png" alt="<Token name>"></span>
  <span class="wwf__name"><Token name></span>
</div>
```

Logos are shown small; 64 to 128 px square PNGs are enough.

### FAQ entry

```html
<div class="faq__item">
  <p class="faq__q">Question?</p>
  <p class="faq__a">Answer, in voice.</p>
</div>
```

### Doorstep cards

Card artwork lives in `assets/doorstep/` (`card-1.webp` to `card-3.webp`). Each image appears twice: as an `<img>` in `index.html` and as a CSS background in `styles.css` (`.how__card--01::after` and its siblings). Replace both paths together, then bump `styles.css?v=`.

## Publishing the token address

The page is in its pre-launch state. The hero chip shows a notice instead of an address and has no copy button, and every launchpad link points to the stonkfun.xyz home page. Never put an address on the page before it is the official one: people copy whatever the chip shows.

At launch, make these changes in one pull request:

| File | Change |
| --- | --- |
| `index.html` | `.hero__ca`: remove the `hero__ca--pending` modifier. |
| `index.html` | `#caValue`: remove `hero__ca-value--pending`, put the address in the text and in a `title` attribute. |
| `index.html` | After `#caValue`, add the copy button back: `<button class="copy-btn" id="copyBtn" type="button">copy</button>`. `script.js` wires it automatically when it exists. |
| `index.html` | Hero launchpad line (`.hero__launchpad`): "launches on" becomes "launched on", and the link goes to `https://www.stonkfun.xyz/token/<address>`. |
| `index.html` | Rewards footnote link (`.rewards__footnote`) and the "Stonk" button in the buy section: the same token URL. |
| `api/rewards.js` | `MINT` constant. This one value turns the rewards panel and the buy section's holder line live; while it is empty, both stay in their pre-launch state. |

Then check:

```bash
grep -rn "<address>" index.html api/
```

The buy section has no market link before launch. To add one (for example Axiom), use the market's address, which is not the mint, and give the link the `btn btn--outline-light` classes next to the "Stonk" button.

The `.hero__ca--pending` and `.hero__ca-value--pending` rules in `styles.css` can stay: nothing uses them once the modifiers are gone.

## Social previews

`og:*` and `twitter:*` tags point to `https://www.bitcatsol.com/assets/catlogo.png` (4320 x 4320). Platforms prefer a 1200 x 630 image for `summary_large_image`; a dedicated card image would crop better. If the image changes, keep the absolute URL on the `www` host and update `og:image:width` and `og:image:height`.
