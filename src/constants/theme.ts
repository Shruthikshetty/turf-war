/**
 * Centralized theme tokens for Turf.io.
 * Kept intentionally small so every screen reuses the same palette.
 */

export const colors = {
  // Brand & accents
  primary: {
    main: "#22C55E",
    light: "#4ADE80",
    dark: "#15803D",
    deep: "#145A32",
  },
  secondary: "#38BDF8",
  accent: "#FACC15",
  gold: {
    main: "#D97706",
    border: "#FDE047",
    soft: "rgba(250, 204, 21, 0.14)",
    text: "#FFFBEB",
  },
  danger: {
    main: "#F43F5E",
    border: "#FDA4AF",
    soft: "rgba(244, 63, 94, 0.9)",
  },
  warning: {
    soft: "rgba(245, 158, 11, 0.14)",
    border: "rgba(251, 191, 36, 0.6)",
    text: "#FDE68A",
  },

  // Backgrounds & surfaces
  background: {
    main: "#141026",
    glowTop: "#24194A",
    glowBottom: "#1B1538",
    backdrop: "rgba(10, 8, 22, 0.72)",
  },
  surface: {
    main: "rgba(28, 22, 54, 0.85)",
    active: "rgba(44, 58, 108, 0.82)",
    panel: "rgba(15, 23, 42, 0.75)",
    muted: "rgba(148, 163, 184, 0.14)",
    disabled: "#334155",
  },

  // Borders
  border: {
    main: "rgba(138, 122, 214, 0.35)",
    muted: "rgba(148, 163, 184, 0.25)",
    accent: "rgba(56, 189, 248, 0.4)",
    white: "rgba(255, 255, 255, 0.35)",
  },

  // Effects
  glow: {
    purple: "rgba(124, 58, 237, 0.22)",
    cyan: "rgba(56, 189, 248, 0.14)",
  },
  overlay: {
    light: "rgba(255, 255, 255, 0.3)",
    dark: "rgba(0, 0, 0, 0.35)",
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
