# Turf Wars

A 3D real-time territory capture game built with React Native, Expo, TypeScript, and Three.js via `expo-gl` — featuring Solo vs Bot and local LAN/hotspot UDP multiplayer.

## Features

- **Circular 3D arena** rendered with Three.js (`expo-gl`), custom GLSL floor shaders, textured territories, and 3D trail ribbons
- **Continuous steering** via an invisible floating touch joystick over the game canvas
- **Territory capture** using a high-resolution `TerritoryMask` (`220×220`) with flood-fill loop closing
- **Trail-cut kills & respawn** — cutting another player's active trail kills them and tracks kill counts; eliminated players respawn after 10 seconds while keeping their claimed territory
- **Coin rewards** — earn coins per kill and for winning at the end of each match (displayed in the Lobby and Game Over modal)
- **Solo mode** against a bot opponent with a 3-minute match timer (or instant win at 100%)
- **Local multiplayer** over UDP (`react-native-udp`) with host/client sessions, lobby management, and synced player positions, trails, kills, and captures
- **Character selection** with 13 playable 3D `.glb` cube avatars (Classic, Cat, Chicken, Cow, Duck, Shroom, Octopus, Panda, Penguin, Shark, Slime, Cyber, Nigiri)
- **Player customization** for display name and territory color
- **HUD & Game Over modal** with live territory percentage, kill counter, respawn countdown, rank, coin rewards, and restart

## Tech Stack

- **Framework:** React Native `0.88` with Expo `~58` + Expo Router
- **Language:** TypeScript `~6.0`
- **3D Rendering:** Three.js (`^0.188`) via `expo-gl` and `expo-asset`
- **Multiplayer:** `react-native-udp` + `expo-network`
- **Input:** `react-native-gesture-handler` and `PanResponder`
- **State:** Zustand `^5` (UI / HUD / lobby / coins state)
- **Responsiveness:** `wp`, `hp`, `rf` helpers in `src/utils/responsive.ts`

## Project Structure

```text
assets/
├── images/             # Character preview thumbnails
├── models/             # Low-poly .glb 3D character models
├── textures/           # Character and territory textures
└── expo.icon/          # iOS app icon

src/
├── app/                # Expo Router pages (index.tsx + index.style.ts)
│   ├── _layout.tsx
│   ├── index.tsx       # Lobby
│   ├── characters/     # Character select
│   ├── multiplayer/    # LAN/hotspot multiplayer lobby
│   └── game/           # Active match
├── components/         # Reusable UI (GameCanvas, HudOverlay, GameOverModal)
├── core/               # Pure game engine (config, engine, territory)
├── graphics/           # Three.js scene, camera, arena, player models & GLB loader
├── multiplayer/        # Local UDP session, protocol & transport
├── constants/          # Characters and centralized theme tokens
├── store/              # UI/HUD/coins state (Zustand)
├── types/              # Shared TypeScript types
└── utils/              # Responsive sizing helpers
```

## Conventions

- **Routes:** Each page lives in `src/app/` as `index.tsx` with its styles beside it in `index.style.ts`.
- **Styling & theme:** Styles live in `*.style.ts` and pull colors from the compact `colors` palette in `src/constants/theme.ts`.
- **Components:** Reusable UI lives in `src/components/<Name>/<Name>.tsx` + `<Name>.style.ts`, exported from `src/components/index.ts`.
- **Engine isolation:** `src/core/` has zero React imports and runs decoupled inside `requestAnimationFrame`; networking stays in `src/multiplayer/`.
- **Responsive layout:** Use `wp()`, `hp()`, and `rf()` from `@/utils` for sizing and typography.

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the Expo dev server:

   ```bash
   npm start
   ```

3. Useful scripts:

   ```bash
   npm run android
   npm run ios
   npm run web
   npm run lint
   npm run android:debug
   npm run android:release
   npm run android:install:debug
   npm run android:install:release
   ```

## License

- **Source code:** [MIT License](LICENSE)
- **Assets (`assets/`) & branding:** All Rights Reserved — see [assets/LICENSE](assets/LICENSE). Do not copy, modify, redistribute, or reuse without written permission.

## demo

<img width="341" height="778" alt="image" src="https://github.com/user-attachments/assets/504a1c7b-1d96-4101-b315-b119e41e27ba" />
