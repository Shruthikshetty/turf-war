/**
 * Placeholder for Three.js Scene and lighting configuration.
 * Will be implemented when wiring `three` + `expo-gl`.
 */
export interface SceneContext {
  width: number;
  height: number;
  dispose: () => void;
}

export function createGameScene(width: number, height: number): SceneContext {
  // TODO: Initialize THREE.Scene, AmbientLight, DirectionalLight, and Renderer.
  return {
    width,
    height,
    dispose: () => {
      // TODO: Dispose geometries, materials, and renderer resources.
    },
  };
}
