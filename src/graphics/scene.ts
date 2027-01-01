import * as THREE from "three";
import type { ExpoWebGLRenderingContext } from "expo-gl";
import { colors } from "@/constants";

export interface SceneContext {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  width: number;
  height: number;
  dispose: () => void;
}

/**
 * Initializes the Three.js Scene, lighting, and WebGLRenderer
 * bound directly to the `expo-gl` context.
 */
export function createGameScene(
  gl: ExpoWebGLRenderingContext,
  _arenaRadius?: number
): SceneContext {
  const width = gl.drawingBufferWidth;
  const height = gl.drawingBufferHeight;

  // expo-gl logs warnings for unsupported pixelStorei params (e.g.
  // UNPACK_COLORSPACE_CONVERSION_WEBGL / UNPACK_FLIP_Y_WEBGL) on every
  // texture upload. All our textures already set flipY = false.
  const originalPixelStorei = gl.pixelStorei.bind(gl);
  gl.pixelStorei = (pname: number, param: number | boolean) => {
    if (pname === gl.UNPACK_ALIGNMENT || pname === gl.PACK_ALIGNMENT) {
      originalPixelStorei(pname, param);
    }
  };

  // Provide a minimal canvas shim so Three.js does not call document.createElementNS in React Native
  const canvas = {
    width,
    height,
    clientWidth: width,
    clientHeight: height,
    style: {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    getContext: () => gl,
  } as unknown as HTMLCanvasElement;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl as unknown as WebGLRenderingContext,
    antialias: true,
    alpha: false,
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.setClearColor(new THREE.Color(colors.background.main), 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(colors.background.main);

  // Clean balanced lighting so the circular arena, territory tint, and 3D hero pop
  const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x24194a, 1.4);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
  keyLight.position.set(16, 28, 18);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
  rimLight.position.set(-18, 14, -14);
  scene.add(rimLight);

  return {
    scene,
    renderer,
    width,
    height,
    dispose: () => {
      renderer.dispose();
    },
  };
}
