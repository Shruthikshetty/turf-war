import type { ArenaShape } from "@/types";
import floorNeonAsset from "../../assets/textures/floor-neon.jpg";
import floorCyberAsset from "../../assets/textures/floor-cyber.jpg";
import floorIceAsset from "../../assets/textures/floor-ice.jpg";
import floorLavaAsset from "../../assets/textures/floor-lava.jpg";

export type MapId =
  | "nebula"
  | "island"
  | "cyber"
  | "glacier"
  | "magma"
  | "citadel";

export interface ArenaMapTheme {
  floorCenter: string;
  floorEdge: string;
  ringColor: string;
  rimColor: string;
  accentColor: string;
  shape: ArenaShape;
  floorTexture?: number;
}

export interface ArenaMapDefinition extends ArenaMapTheme {
  id: MapId;
  name: string;
  shapeLabel: string;
  spaceLabel: string;
  arenaRadius: number;
  unlockLevel: number;
}

export const DEFAULT_MAP_ID: MapId = "nebula";

export const ARENA_MAPS: readonly ArenaMapDefinition[] = [
  {
    id: "nebula",
    name: "Nebula",
    shape: "circle",
    shapeLabel: "CIRCLE",
    spaceLabel: "Classic smooth ring",
    arenaRadius: 22,
    unlockLevel: 1,
    accentColor: "#38BDF8",
    floorCenter: "#251F41",
    floorEdge: "#1D1837",
    ringColor: "#3B3468",
    rimColor: "#141026",
    floorTexture: floorNeonAsset,
  },
  {
    id: "island",
    name: "Wild Island",
    shape: "island",
    shapeLabel: "RANDOM",
    spaceLabel: "New organic island every match",
    arenaRadius: 23,
    unlockLevel: 2,
    accentColor: "#34D399",
    floorCenter: "#1D3B32",
    floorEdge: "#122620",
    ringColor: "#10B981",
    rimColor: "#0B1915",
  },
  {
    id: "cyber",
    name: "Lagoon",
    shape: "clover",
    shapeLabel: "CLOVER",
    spaceLabel: "3-lobe curved bays",
    arenaRadius: 22,
    unlockLevel: 3,
    accentColor: "#2DD4BF",
    floorCenter: "#112438",
    floorEdge: "#0B1826",
    ringColor: "#1E5F74",
    rimColor: "#071019",
    floorTexture: floorCyberAsset,
  },
  {
    id: "glacier",
    name: "Twin Coves",
    shape: "peanut",
    shapeLabel: "COVES",
    spaceLabel: "Curved twin-bay chokepoint",
    arenaRadius: 23,
    unlockLevel: 5,
    accentColor: "#7DD3FC",
    floorCenter: "#263B52",
    floorEdge: "#1B2C3E",
    ringColor: "#5C8FB8",
    rimColor: "#101B28",
    floorTexture: floorIceAsset,
  },
  {
    id: "magma",
    name: "Coral Reef",
    shape: "starfish",
    shapeLabel: "REEF",
    spaceLabel: "5 curved peninsulas",
    arenaRadius: 23,
    unlockLevel: 8,
    accentColor: "#FB923C",
    floorCenter: "#3A1E1E",
    floorEdge: "#261213",
    ringColor: "#9A3412",
    rimColor: "#180A0B",
    floorTexture: floorLavaAsset,
  },
  {
    id: "citadel",
    name: "Royal Atoll",
    shape: "waves",
    shapeLabel: "ATOLL",
    spaceLabel: "Sweeping 4-wave island",
    arenaRadius: 23,
    unlockLevel: 12,
    accentColor: "#FACC15",
    floorCenter: "#1C2E2B",
    floorEdge: "#121E1C",
    ringColor: "#A16207",
    rimColor: "#0A1211",
  },
];

export function getMapById(id: MapId): ArenaMapDefinition {
  return ARENA_MAPS.find((m) => m.id === id) ?? ARENA_MAPS[0];
}
