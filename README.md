# Turf War (`TURF.IO`)

A 3D real-time territory capture game built with React Native, Expo, TypeScript (strict mode), and Three.js via `expo-gl` — featuring Solo vs Bot and local hotspot UDP multiplayer.

## Tech Stack

- **Framework:** React Native with Expo (Managed Workflow) + Expo Router
- **Language:** TypeScript (strict mode)
- **3D Rendering (planned):** Three.js via `expo-gl` (`InstancedMesh` batching)
- **Input:** `react-native-gesture-handler` (swipe gestures / virtual joystick)
- **State:** Zustand (HUD / UI overlays only)
- **Responsiveness:** `wp`, `hp`, `rf` helpers in `src/utils/responsive.ts`

## Project Structure

```text
assets/
├── fonts/              # Custom fonts
├── icons/              # App and HUD icons
├── models/             # Low-poly .glb 3D assets (avatars, props)
└── textures/           # Game textures

src/
├── app/                # Expo Router routes only
│   ├── _layout.tsx
│   └── index.tsx
├── screens/            # Page UI (each with .tsx, .style.ts, index.ts)
│   └── GameScreen/
├── components/         # Reusable UI (each with .tsx, .style.ts, index.ts)
│   ├── GameCanvas/
│   ├── HudOverlay/
│   ├── Joystick/
│   └── GameOverModal/
├── core/               # Headless, zero-React game engine
│   ├── config.ts
│   ├── grid.ts
│   ├── collision.ts
│   ├── ai.ts
│   └── engine.ts
├── graphics/           # Three.js scene, camera rig, InstancedMesh renderers
│   ├── scene.ts
│   ├── camera.ts
│   └── gridRenderer.ts
├── hooks/              # Bridges between headless loop and React lifecycle
│   ├── useGameLoop.ts
│   └── useGameControls.ts
├── store/              # UI/HUD overlay state (Zustand)
│   └── gameStore.ts
├── types/              # Centralized TypeScript types
│   └── game.ts
└── utils/              # Shared helpers (responsive sizing)
    └── responsive.ts
```

## Conventions

- **Routes:** Only route files live in `src/app/`. Screen implementations live in `src/screens/`.
- **Styling:** Every screen and component separates markup (`Name.tsx`), styles (`Name.style.ts`), and exports (`index.ts`).
- **Engine isolation:** `src/core/` has zero React imports and runs decoupled inside `requestAnimationFrame`.
- **Responsive layout:** Use `wp()`, `hp()`, and `rf()` from `@/utils` for sizing and typography.

## MVP Scope

- Flat 2D grid (80×80 default) viewed from an isometric/top-down 3D camera
- Continuous forward movement with 4-directional turning (no instant 180° reversal)
- Trail creation outside home territory and flood-fill territory capture on return
- Eliminations: wall crash, enemy trail cut, self-collision, head-to-head
- 2–3 heuristic bot opponents
- Real-time HUD (territory %, leaderboard) and Game Over modal with Play Again

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the Expo dev server:

   ```bash
   npx expo start
   ```

3. Useful scripts:

   ```bash
   npm run android
   npm run ios
   npm run web
   npm run lint
   ```
## demo

<img width="341" height="778" alt="image" src="https://github.com/user-attachments/assets/504a1c7b-1d96-4101-b315-b119e41e27ba" />

