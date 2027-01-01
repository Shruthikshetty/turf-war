# 3D Models

Place low-poly `.glb` (or `.gltf`) 3D assets here for hero and decorative elements:
- Player and bot avatars / skins
- Map border props (rocks, trees, island base)
- Optional power-ups

Keep models lightweight (low poly count, small textures or vertex colors) for 60 FPS with `expo-gl`.
Do **not** use `.glb` files for grid tiles or trails — those are rendered procedurally via `InstancedMesh` in `src/graphics/`.
