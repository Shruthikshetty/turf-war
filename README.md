# Turf Wars

A 3D real-time territory capture game built with React Native, Expo, TypeScript, and Three.js via `expo-gl` — featuring Solo vs Bot and local LAN/hotspot UDP multiplayer.

## Features

- **Circular 3D arena** rendered with Three.js (`expo-gl`), custom GLSL floor shaders, textured territories, and 3D trail ribbons
- **Continuous steering** via an invisible floating touch joystick over the game canvas
- **Territory capture** using a high-resolution `TerritoryMask` (`220×220`) with flood-fill loop closing
- **Solo mode** against a bot opponent with a 3-minute match timer
- **Local multiplayer** over UDP (`react-native-udp`) with host/client sessions, lobby management, and synced player positions, trails, and captures
- **Character selection** with 13 playable 3D `.glb` cube avatars (Classic, Cat, Chicken, Cow, Duck, Shroom, Octopus, Panda, Penguin, Shark, Slime, Cyber, Nigiri)
- **Player customization** for display name and territory color
- **HUD & Game Over modal** with live territory percentage, rankings, leaderboard, best percentage tracking, and restart

## Tech Stack

- **Framework:** React Native `0.88` with Expo `~58` + Expo Router
- **Language:** TypeScript `~6.0`
- **3D Rendering:** Three.js (`^0.188`) via `expo-gl` and `expo-asset`
- **Multiplayer:** `react-native-udp` + `expo-network`
- **Input:** `react-native-gesture-handler` and `PanResponder`
- **State:** Zustand `^5` (UI / HUD / lobby state)
- **Responsiveness:** `wp`, `hp`, `rf` helpers in `src/utils/responsive.ts`

## Project Structure

```text
assets/
├── images/             # Character preview thumbnails
├── models/             # Low-poly .glb 3D character models
└── textures/           # Character and territory textures

src/
├── app/                # Expo Router routes only
│   ├── _layout.tsx
│   ├── index.tsx       # Lobby
│   ├── characters.tsx  # Character select
│   ├── multiplayer.tsx # LAN/hotspot multiplayer lobby
│   └── game.tsx        # Active match
├── screens/            # Screen UI (.tsx, .style.ts, index.ts)
│   ├── LobbyScreen/
│   ├── CharacterSelectScreen/
│   ├── MultiplayerScreen/
│   └── GameScreen/
├── components/         # Reusable UI (.tsx, .style.ts, index.ts)
│   ├── GameCanvas/
│   ├── HudOverlay/
│   ├── Joystick/
│   └── GameOverModal/
├── core/               # Headless, zero-React game engine
│   ├── config.ts
│   ├── engine.ts
│   ├── territory.ts
│   ├── collision.ts
│   ├── ai.ts
│   └── grid.ts
├── graphics/           # Three.js scene, camera rig, arena & model renderers
│   ├── scene.ts
│   ├── camera.ts
│   ├── arenaRenderer.ts
│   ├── playerModel.ts
│   ├── glbLoader.ts
│   └── gridRenderer.ts
├── multiplayer/        # Local UDP session, protocol, and transport
│   ├── session.ts
│   ├── protocol.ts
│   ├── network.ts
│   ├── transport.ts
│   └── udpTransport.ts
├── constants/          # Characters and theme constants
├── hooks/              # Game loop and control hooks
├── store/              # UI/HUD overlay state (Zustand)
├── types/              # Shared TypeScript types
└── utils/              # Responsive sizing helpers
```

## Conventions

- **Routes:** Only route files live in `src/app/`. Screen implementations live in `src/screens/`.
- **Styling:** Screens and components separate markup (`Name.tsx`), styles (`Name.style.ts`), and exports (`index.ts`).
- **Engine isolation:** `src/core/` has zero React imports and runs decoupled inside `requestAnimationFrame`.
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
