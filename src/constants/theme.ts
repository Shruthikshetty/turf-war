/**
 * Centralized theme tokens for Turf.io.
 *
 * Colors are grouped semantically (main / light / dark / etc.)
 * so every screen and component stays consistent and readable.
 */

export const colors = {
  // Brand & accents
  primary: {
    main: "#22C55E",
    light: "#4ADE80",
    dark: "#15803D",
  },
  secondary: "#38BDF8",
  accent: "#FACC15",
  gold: {
    main: "#EAB308",
    border: "#FDE047",
    text: "#FFFBEB",
  },

  // Backgrounds & surfaces
  background: {
    main: "#141026",
    glowTop: "#24194A",
    glowBottom: "#1B1538",
  },
  surface: {
    main: "rgba(38, 32, 68, 0.72)",
    active: "rgba(44, 58, 108, 0.78)",
    muted: "rgba(58, 56, 86, 0.45)",
    input: "rgba(16, 14, 32, 0.55)",
  },

  // Borders
  border: {
    main: "rgba(138, 122, 214, 0.35)",
    muted: "rgba(160, 165, 200, 0.18)",
    input: "rgba(148, 163, 184, 0.3)",
  },

  // Status
  success: {
    main: "#22C55E",
    soft: "rgba(22, 163, 74, 0.22)",
    text: "#86EFAC",
  },

  // Typography & neutrals
  text: {
    primary: "#F8FAFC",
    secondary: "#CBD5E1",
    muted: "#94A3B8",
  },
  white: "#FFFFFF",
  black: "#000000",
  ink: "#0F172A",
} as const;

export const theme = {
  dark: true,
  colors,
} as const;

export type AppTheme = typeof theme;
export type AppColors = typeof colors;
