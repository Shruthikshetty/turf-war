import type {
  CellState,
  Direction,
  GameConfig,
  GameSnapshot,
  GameStatus,
  LeaderboardEntry,
  OwnerId,
  PlayerState,
} from "@/types";
import { DEFAULT_GAME_CONFIG, PLAYER_PALETTES } from "./config";
import { createGrid, claimSpawnCluster } from "./grid";
import { isValidTurn } from "./collision";

/**
 * Headless, zero-React game engine for Turf War.
 * Owns the grid matrix, player/bot states, ticks, and snapshot generation.
 */
export class GameEngine {
  public readonly config: GameConfig;
  public grid: CellState[][] = [];
  public players: PlayerState[] = [];
  public status: GameStatus = "idle";

  constructor(config: Partial<GameConfig> = {}) {
    this.config = { ...DEFAULT_GAME_CONFIG, ...config };
    this.reset();
  }

  public reset(): void {
    const { gridSize, spawnSize, botCount } = this.config;
    this.grid = createGrid(gridSize);
    this.players = [];
    this.status = "playing";

    const spawnPoints = [
      { x: Math.floor(gridSize * 0.25), y: Math.floor(gridSize * 0.25) },
      { x: Math.floor(gridSize * 0.75), y: Math.floor(gridSize * 0.25) },
      { x: Math.floor(gridSize * 0.25), y: Math.floor(gridSize * 0.75) },
      { x: Math.floor(gridSize * 0.75), y: Math.floor(gridSize * 0.75) },
    ];

    const totalPlayers = Math.min(1 + botCount, PLAYER_PALETTES.length);
    for (let i = 0; i < totalPlayers; i += 1) {
      const palette = PLAYER_PALETTES[i];
      const spawn = spawnPoints[i];
      const ownedCount = claimSpawnCluster(
        this.grid,
        spawn,
        spawnSize,
        palette.id
      );

      this.players.push({
        id: palette.id,
        name: palette.name,
        color: palette.color,
        trailColor: palette.trailColor,
        isBot: i > 0,
        isAlive: true,
        position: { ...spawn },
        direction: "right",
        nextDirection: "right",
        trail: [],
        ownedCount,
      });
    }
  }

  public setDirection(playerId: OwnerId, direction: Direction): void {
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive) {
      return;
    }
    if (isValidTurn(player.direction, direction)) {
      player.nextDirection = direction;
    }
  }

  public tick(): void {
    if (this.status !== "playing") {
      return;
    }
    // TODO: Advance bots, move players, update trails, capture & resolve collisions.
  }

  public getSnapshot(): GameSnapshot {
    const totalCells = this.config.gridSize * this.config.gridSize;
    const sorted = [...this.players].sort((a, b) => b.ownedCount - a.ownedCount);

    const leaderboard: LeaderboardEntry[] = sorted.map((player, index) => ({
      id: player.id,
      name: player.name,
      color: player.color,
      ownedCount: player.ownedCount,
      percentage: Number(((player.ownedCount / totalCells) * 100).toFixed(1)),
      rank: index + 1,
      isLocalPlayer: !player.isBot,
      isAlive: player.isAlive,
    }));

    const localEntry = leaderboard.find((entry) => entry.isLocalPlayer);

    return {
      status: this.status,
      playerPercentage: localEntry?.percentage ?? 0,
      playerRank: localEntry?.rank ?? leaderboard.length,
      leaderboard,
    };
  }
}
