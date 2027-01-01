import { useMemo } from "react";
import { View } from "react-native";
import { isInsideArena } from "@/core";
import type { ArenaShape } from "@/types";

interface ArenaShapePreviewProps {
  shape: ArenaShape;
  fillColor: string;
  borderColor: string;
  size?: number;
  seed?: number;
}

const ROWS = 22;
const COLS = 40;

interface ScanSegment {
  key: string;
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Renders a crisp, zero-dependency silhouette preview of any ArenaShape
 * using horizontal scanline segments computed from the exact arena math.
 */
export function ArenaShapePreview({
  shape,
  fillColor,
  borderColor,
  size = 44,
  seed = 7,
}: ArenaShapePreviewProps) {
  const { segments, rowHeight } = useMemo(() => {
    const out: ScanSegment[] = [];
    const h = size / ROWS;
    const scale = 1.18;

    for (let r = 0; r < ROWS; r += 1) {
      const y = ((r + 0.5) / ROWS) * 2 - 1;
      const worldY = y * scale;
      let startCol = -1;

      for (let c = 0; c <= COLS; c += 1) {
        const inside =
          c < COLS
            ? isInsideArena(
                (((c + 0.5) / COLS) * 2 - 1) * scale,
                worldY,
                1,
                shape,
                seed,
              )
            : false;

        if (inside && startCol === -1) {
          startCol = c;
        } else if (!inside && startCol !== -1) {
          const left = (startCol / COLS) * size;
          const width = ((c - startCol) / COLS) * size;
          out.push({
            key: `${r}-${startCol}`,
            top: r * h,
            left,
            width,
            height: h + 0.6,
          });
          startCol = -1;
        }
      }
    }

    return { segments: out, rowHeight: h };
  }, [shape, size, seed]);

  return (
    <View
      style={{
        width: size,
        height: size,
        position: "relative",
      }}
    >
      {/* Slightly expanded border silhouette */}
      {segments.map((seg) => (
        <View
          key={`b-${seg.key}`}
          style={{
            position: "absolute",
            top: seg.top - 1.2,
            left: seg.left - 1.2,
            width: seg.width + 2.4,
            height: seg.height + 2.4,
            borderRadius: rowHeight,
            backgroundColor: borderColor,
          }}
        />
      ))}
      {/* Inner map fill */}
      {segments.map((seg) => (
        <View
          key={`f-${seg.key}`}
          style={{
            position: "absolute",
            top: seg.top,
            left: seg.left,
            width: seg.width,
            height: seg.height,
            borderRadius: rowHeight / 2,
            backgroundColor: fillColor,
          }}
        />
      ))}
    </View>
  );
}
