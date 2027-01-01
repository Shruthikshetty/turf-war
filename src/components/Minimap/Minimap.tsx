import { useEffect, useState, type MutableRefObject } from "react";
import { View } from "react-native";
import { ArenaShapePreview } from "@/components/ArenaShapePreview/ArenaShapePreview";
import { colors } from "@/constants";
import { isInsideArena, type GameEngine } from "@/core";
import type { ArenaShape } from "@/types";
import { MINIMAP_SIZE, styles } from "./Minimap.style";

const GRID_RES = 16;
const INNER_SIZE = MINIMAP_SIZE - 4;
const CELL_SIZE = INNER_SIZE / GRID_RES;
const SHAPE_SCALE = 1.18;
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
  shape: ArenaShape;
  seed: number;
  cells: MinimapCell[];
  dots: MinimapDot[];
}

interface MinimapProps {
  engineRef: MutableRefObject<GameEngine>;
  visible?: boolean;
  floorColor?: string;
  borderColor?: string;
}

/**
 * Lightweight shaped minimap sampled from the headless GameEngine
 * at ~8 Hz so it never impacts 60 FPS gameplay rendering.
 */
export function Minimap({
  engineRef,
  visible = true,
  floorColor = colors.surface.panel,
  borderColor = colors.secondary,
}: MinimapProps) {
  const [state, setState] = useState<MinimapState>({
    shape: "circle",
    seed: 1,
    cells: [],
    dots: [],
  });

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
      const arenaShape = engine.config.arenaShape ?? "circle";
      const arenaSeed = engine.config.arenaSeed ?? 1;
      const localPlayer = players.find((p) => p.id === localPlayerId);
      const localTeamId = localPlayer?.teamId;

      const colorById = new Map<number, string>();
      for (let i = 0; i < players.length; i += 1) {
        colorById.set(players[i].id, players[i].color);
      }

      // Downsample territory mask strictly inside the true arena shape
      const cells: MinimapCell[] = [];
      const maskSize = mask.size;

      for (let gy = 0; gy < GRID_RES; gy += 1) {
        const ny = (((gy + 0.5) / GRID_RES) * 2 - 1) * SHAPE_SCALE;
        const wy = ny * arenaRadius;
        for (let gx = 0; gx < GRID_RES; gx += 1) {
          const nx = (((gx + 0.5) / GRID_RES) * 2 - 1) * SHAPE_SCALE;
          const wx = nx * arenaRadius;

          if (!isInsideArena(wx, wy, arenaRadius, arenaShape, arenaSeed)) {
            continue;
          }

          const mx = Math.min(
            maskSize - 1,
            Math.max(0, Math.floor((wx / (arenaRadius * 2) + 0.5) * maskSize)),
          );
          const my = Math.min(
            maskSize - 1,
            Math.max(0, Math.floor((wy / (arenaRadius * 2) + 0.5) * maskSize)),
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

      // Live player & bot dots scaled to match ArenaShapePreview exactly
      const halfPx = INNER_SIZE / 2;
      const dots: MinimapDot[] = [];
      for (let i = 0; i < players.length; i += 1) {
        const p = players[i];
        if (!p.isAlive) {
          continue;
        }
        const nx = p.position.x / (arenaRadius * SHAPE_SCALE);
        const ny = p.position.y / (arenaRadius * SHAPE_SCALE);

        dots.push({
          id: p.id,
          x: halfPx + nx * halfPx,
          y: halfPx + ny * halfPx,
          color: p.color,
          isLocal: p.id === localPlayerId,
          isAlly:
            p.id !== localPlayerId &&
            localTeamId !== undefined &&
            p.teamId === localTeamId,
          isOutside: p.isOutside,
        });
      }

      setState({ shape: arenaShape, seed: arenaSeed, cells, dots });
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
        {/* True arena shape silhouette matching the 3D map */}
        <ArenaShapePreview
          shape={state.shape}
          seed={state.seed}
          fillColor={floorColor}
          borderColor={borderColor}
          size={INNER_SIZE}
        />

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
