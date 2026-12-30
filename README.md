# Splendor — `wyslucha.com/splendor/`

Standalone browser implementation of **Splendor** against AI opponents (`easy`, `medium`, `hard`), served at **`https://wyslucha.com/splendor/`** via a uniform Cloudflare Worker + Static Assets deployment.

## Features

- Full official Splendor rules: 90 balanced development cards across 3 tiers (40 Tier I, 30 Tier II, 20 Tier III), 10 Renaissance noble tiles (`players + 1` revealed), scaled gem supply for 2, 3, or 4 players (4 / 5 / 7 gems + 5 gold wildcards), taking 3 distinct gems or 2 matching gems (when `>= 4` remain), reserving face-up or blind top-deck cards (max 3 in hand, +1 gold if available), permanent gem discounts, 10-token hand limit with discard phase, automatic/chosen noble visits (max 1 per turn), final-round completion at 15+ prestige points, and fewest-cards tie-breaker.
- Three AI difficulty tiers (`easy`, `medium`, `hard`) for 2-, 3-, or 4-player games.
- Renaissance merchant tabletop aesthetic with custom SVG gem medallions, faceted card illustrations, noble portraits, optional Web Audio cues, local win/score statistics, Polish (default) & English interface, responsive desktop/mobile layout, and zero-`unsafe-inline` strict CSP.

## Architecture

- **`worker/index.js`**: Cloudflare Worker enforcing strict security headers (`script-src 'self'`, `style-src 'self'`), exact `/splendor` prefix boundary on `wyslucha.com`, canonical `/splendor` → `/splendor/` redirect, path-traversal guard, `*.workers.dev` blocking, and strict static asset allowlist.
- **`public/`**: Zero-dependency ES modules (`constants.js`, `cards.js`, `engine.js`, `ai.js`, `audio.js`, `stats.js`, `main.js`) with relative `./` paths.
- **`test/splendor.test.js` & `worker/index.test.js`**: Node built-in test suite covering deck/noble invariants, rules edge cases, full AI-vs-AI simulations, and Worker security/routing.

## Local Development

```bash
npm install
npm test
npm run dev
```

## One-Time Cloudflare Workers Builds Setup

1. Open **Cloudflare Dashboard → Workers & Pages → Create → Import a repository**.
2. Select **`mattino789/splendor`**.
3. Configure:
   - **Production branch:** `main`
   - **Build command:** `npm test`
   - **Deploy command:** `npx wrangler deploy`
4. Deploy — Cloudflare automatically mounts the Worker on `wyslucha.com/splendor*` (taking precedence over `wyslucha.com/*`).
