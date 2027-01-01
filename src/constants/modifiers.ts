import type { MatchModifierId } from "@/types";

export interface MatchModifierDefinition {
  id: MatchModifierId;
  name: string;
  shortLabel: string;
  emoji: string;
  description: string;
  accentColor: string;
  speedMultiplier: number;
  arenaRadiusMultiplier: number;
  matchDurationSec?: number;
  suddenDeath?: boolean;
}

export const DEFAULT_MODIFIER_ID: MatchModifierId = "standard";

export const MATCH_MODIFIERS: readonly MatchModifierDefinition[] = [
  {
    id: "standard",
    name: "Classic",
    shortLabel: "CLASSIC",
    emoji: "🎯",
    description: "Balanced speed & 3:00 match",
    accentColor: "#38BDF8",
    speedMultiplier: 1.0,
    arenaRadiusMultiplier: 1.0,
  },
  {
    id: "turbo",
    name: "2x Speed",
    shortLabel: "TURBO",
    emoji: "⚡",
    description: "High-speed chaotic action",
    accentColor: "#FACC15",
    speedMultiplier: 1.55,
    arenaRadiusMultiplier: 1.0,
  },
  {
    id: "sudden_death",
    name: "Sudden Death",
    shortLabel: "1-LIFE",
    emoji: "💀",
    description: "No respawns • Fast 1:00 duel",
    accentColor: "#F43F5E",
    speedMultiplier: 1.1,
    arenaRadiusMultiplier: 0.92,
    matchDurationSec: 60,
    suddenDeath: true,
  },
  {
    id: "giant",
    name: "Giant Arena",
    shortLabel: "GIANT",
    emoji: "🌍",
    description: "Massive turf • Huge captures",
    accentColor: "#34D399",
    speedMultiplier: 1.15,
    arenaRadiusMultiplier: 1.32,
  },
];

export function getModifierById(id: MatchModifierId): MatchModifierDefinition {
  return MATCH_MODIFIERS.find((m) => m.id === id) ?? MATCH_MODIFIERS[0];
}
