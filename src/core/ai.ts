import type { Direction, GameConfig, PlayerState } from "@/types";

/**
 * Computes the next heuristic direction for a bot player.
 * Bots wander randomly, avoid walls, and turn back toward home
 * territory when their trail reaches the configured length threshold.
 */
export function computeBotDirection(
  bot: PlayerState,
  _config: GameConfig
): Direction {
  // TODO: Implement heuristic wandering, wall avoidance, and home return.
  return bot.direction;
}
