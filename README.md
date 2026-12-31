# NEON RAVE

An open-source, mobile-first HTML5 arcade zombie runner. Dodge obstacles, survive waves of enemies and build up your RAGE meter to clear the road.

This repository contains the original first playable prototype, with procedural graphics and no external art or audio assets. It is an experimental game, not a finished commercial release.

## Features

- Touch and keyboard controls
- Automatic shooting, escalating enemy waves and obstacles
- Combo scoring and a charged RAGE ability
- Endless Survival and 120-second Sprint modes
- Personal best saved locally in the browser

## Quick start

Requirements: Node.js 20.19+ or 22.12+, npm.

```bash
npm install
npm run dev
```

Open the URL printed by Vite. For mobile testing on the same local network, open the computer's LAN address and Vite port on your phone.

## Controls

| Action | Mobile | Desktop |
| --- | --- | --- |
| Move | Drag horizontally | Left / Right or A / D |
| Fire | Automatic | Automatic |
| Activate RAGE | Tap RAGE when charged | Space when charged |

## Test and build

```bash
npm run test:balance
npm run build
npm run preview
```

The Vite production build is written to `dist/`. It can be hosted on a static web host.

## Tech stack

Phaser 3.90, TypeScript, Vite and browser localStorage.

- `src/main.ts` — game scene, controls, rendering and progression
- `src/balance.ts` — pure game balancing and passability rules
- `tests/balance.mjs` — balancing smoke tests

## Contributing

Issues and pull requests are welcome. Good contributions include mobile performance testing, accessibility and control improvements, game balance, automated tests, and original or appropriately licensed assets. Please describe how to reproduce a bug, including the browser and device.

Before submitting changes, run the balance tests and production build. Do not commit credentials, private files, or third-party assets without redistribution permission.

## Project status

The playable prototype uses temporary procedural graphics. Device performance, touch comfort and game balance still need broader testing. There is no backend, advertising SDK, music or online leaderboard in this edition.

## License

The project's original code is provided under the [MIT License](LICENSE). Third-party dependencies retain their own licenses.
