import { View } from "react-native";
import { styles } from "./LobbyBackground.style";

const GRID_COLS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const GRID_ROWS = [0, 1, 2, 3, 4, 5] as const;

/**
 * Decorative depth background for the lobby: radial spotlights, horizon glow,
 * and perspective turf grid floor.
 */
export function LobbyBackground() {
  return (
    <View pointerEvents="none" style={styles.bgLayer}>
      <View style={styles.spotlightPurple} />
      <View style={styles.spotlightCyan} />

      <View style={styles.horizonContainer}>
        <View style={styles.horizonGlow} />
        <View style={styles.perspectiveFloor}>
          {GRID_ROWS.map((row) => (
            <View
              key={`row-${row}`}
              style={[
                styles.gridRowLine,
                {
                  top: `${(row / GRID_ROWS.length) * 100}%`,
                  opacity: 0.14 + row * 0.08,
                },
              ]}
            />
          ))}
          {GRID_COLS.map((col) => {
            const offset = col - 4;
            return (
              <View
                key={`col-${col}`}
                style={[
                  styles.gridColLine,
                  {
                    left: `${(col / (GRID_COLS.length - 1)) * 100}%`,
                    transform: [{ rotate: `${offset * 11}deg` }],
                  },
                ]}
              />
            );
          })}
        </View>
        <View style={styles.floorFadeTop} />
      </View>
    </View>
  );
}
