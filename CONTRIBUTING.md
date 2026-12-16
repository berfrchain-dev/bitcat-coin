# Contributing

## Workflow

1. Branch from `master`: `feat/<topic>`, `fix/<topic>`, `docs/<topic>` or `chore/<topic>`.
2. Keep each pull request to one concern.
3. Open a pull request and check the Vercel preview before requesting review.
4. Merge only after review. `master` deploys straight to production.

## Commit messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<optional scope>): <imperative summary, 72 characters max>

<optional body: what changed and why>
```

Types in use: `feat`, `fix`, `refactor`, `docs`, `chore`, `perf`. Scopes match page sections or files, for example `intro`, `hero`, `gallery`, `rewards`, `mobile`, `api`.

## Code style

- Two-space indentation, single quotes in JavaScript, semicolons.
- No dependencies or build tooling unless a pull request makes the case for them. three.js is vendored at an exact version in `vendor/three/`; never load scripts from a third-party CDN.
- BEM class names, design tokens from `:root`, `id`s reserved for JavaScript hooks. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#styling-conventions).
- Comments explain why, not what.
- Bump the `?v=` query in `index.html` for every changed stylesheet or script.

## Privacy and secrets

This repository must not contain personal data or secrets.

- **Commit identity.** Use a no-reply address so a personal email never lands in history:

  ```bash
  git config user.email "noreply@bitcatsol.com"
  ```

- **Image and video metadata.** Canva and Photoshop exports embed the account name, user IDs and creation timestamps (XMP, EXIF and PNG text chunks). Strip them before committing, for example:

  ```bash
  exiftool -all= -overwrite_original path/to/image.png
  ```

- **Secrets.** If the site ever needs a key, store it as a Vercel environment variable and read it from `process.env` inside `api/`. Never commit `.env` files or the `.vercel/` folder (both are git-ignored).

## Before opening a pull request

- [ ] The page renders on a narrow phone (360 px) and on desktop.
- [ ] The intro still plays (`?replayIntro`) and still skips under reduced motion.
- [ ] The rewards panel loads in the preview deployment.
- [ ] New images have `alt` text, a reasonable file size and no embedded metadata.
- [ ] `?v=` bumped for changed CSS and JavaScript.
- [ ] No personal data, secrets or local paths in code, comments, assets or commit messages.
