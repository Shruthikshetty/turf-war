import { useEffect, useState, type MutableRefObject } from "react";
import { View } from "react-native";
import type { GameEngine } from "@/core";
import { styles, MINIMAP_SIZE } from "./Minimap.style";

const GRID_RES = 14;
const CELL_SIZE = MINIMAP_SIZE / GRID_RES;
const UPDATE_INTERVAL_MS = 120;

interface MinimapDot {
  id: number;
  x: number;
  y: number;
  color: string;
  isLocal: boolean;
  isAlly: boolean;
  isOutside: boolean;
}

interface MinimapCell {
  key: number;
  left: number;
  top: number;
  color: string;
}

interface MinimapState {
  cells: MinimapCell[];
  dots: MinimapDot[];
}

interface MinimapProps {
  engineRef: MutableRefObject<GameEngine>;
  visible?: boolean;
}

/**
 * Lightweight circular radar minimap sampled from the headless GameEngine
 * at ~8 Hz so it never impacts 60 FPS gameplay rendering.
 */
export function Minimap({ engineRef, visible = true }: MinimapProps) {
  const [state, setState] = useState<MinimapState>({ cells: [], dots: [] });

  useEffect(() => {
    if (!visible) {
      return;
    }

    const sampleEngine = () => {
      const engine = engineRef.current;
      if (!engine) {
        return;
      }

      const { mask, players, localPlayerId } = engine;
      const arenaRadius = Math.max(1, engine.config.arenaRadius);
      const localPlayer = players.find((p) => p.id === localPlayerId);
      const localTeamId = localPlayer?.teamId;

      const colorById = new Map<number, string>();
      for (let i = 0; i < players.length; i += 1) {
        colorById.set(players[i].id, players[i].color);
      }

      // Downsample territory mask into a compact circular grid
      const cells: MinimapCell[] = [];
      const maskSize = mask.size;
      const half = GRID_RES / 2;

      for (let gy = 0; gy < GRID_RES; gy += 1) {
        const ny = (gy + 0.5 - half) / half;
        for (let gx = 0; gx < GRID_RES; gx += 1) {
          const nx = (gx + 0.5 - half) / half;
          if (nx * nx + ny * ny > 0.96) {
            continue;
          }
          const mx = Math.min(
            maskSize - 1,
            Math.max(0, Math.floor(((gx + 0.5) / GRID_RES) * maskSize)),
          );
          const my = Math.min(
            maskSize - 1,
            Math.max(0, Math.floor(((gy + 0.5) / GRID_RES) * maskSize)),
          );
          const ownerId = mask.owners[my * maskSize + mx];
          if (ownerId === 0) {
            continue;
          }
          const color = colorById.get(ownerId);
          if (!color) {
            continue;
          }
          cells.push({
            key: gy * GRID_RES + gx,
            left: gx * CELL_SIZE,
            top: gy * CELL_SIZE,
            color,
          });
        }
      }

      // Live player & bot dots
      const radiusPx = MINIMAP_SIZE / 2;
      const dots: MinimapDot[] = [];
      for (let i = 0; i < players.length; i += 1) {
        const p = players[i];
        if (!p.isAlive) {
          continue;
        }
        const nx = p.position.x / arenaRadius;
        const ny = p.position.y / arenaRadius;
        const clampedLen = Math.hypot(nx, ny);
        const scale = clampedLen > 0.9 ? 0.9 / clampedLen : 1;

        dots.push({
          id: p.id,
          x: radiusPx + nx * scale * radiusPx,
          y: radiusPx + ny * scale * radiusPx,
          color: p.color,
          isLocal: p.id === localPlayerId,
          isAlly:
            p.id !== localPlayerId &&
            localTeamId !== undefined &&
            p.teamId === localTeamId,
          isOutside: p.isOutside,
        });
      }

      setState({ cells, dots });
    };

    sampleEngine();
    const id = setInterval(sampleEngine, UPDATE_INTERVAL_MS);
    return () => clearInterval(id);
  }, [engineRef, visible]);

  if (!visible) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.wrapper}>
      <View style={styles.disc}>
        {state.cells.map((cell) => (
          <View
            key={cell.key}
            style={[
              styles.cell,
              {
                left: cell.left,
                top: cell.top,
                width: CELL_SIZE + 0.6,
                height: CELL_SIZE + 0.6,
                backgroundColor: cell.color,
              },
            ]}
          />
        ))}

        {/* Subtle radar crosshairs */}
        <View style={styles.crosshairH} />
        <View style={styles.crosshairV} />

        {state.dots.map((dot) => {
          const size = dot.isLocal ? 9 : 7;
          return (
            <View
              key={dot.id}
              style={[
                styles.dot,
                {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  left: dot.x - size / 2,
                  top: dot.y - size / 2,
                  backgroundColor: dot.color,
                  borderColor: dot.isLocal
                    ? "#FFFFFF"
                    : dot.isAlly
                      ? "rgba(255,255,255,0.75)"
                      : "rgba(15,23,42,0.85)",
                  borderWidth: dot.isLocal ? 2 : 1.5,
                  zIndex: dot.isLocal ? 3 : 2,
                  opacity: dot.isOutside ? 0.92 : 1,
                },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}
