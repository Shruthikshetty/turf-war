import { Pressable, Text, View } from "react-native";
import type { Direction } from "@/types";
import { styles } from "./Joystick.style";

interface JoystickProps {
  onDirectionChange: (direction: Direction) => void;
}

export function Joystick({ onDirectionChange }: JoystickProps) {
  return (
    <View style={styles.container} pointerEvents="box-none">
      <Pressable
        onPressIn={() => onDirectionChange("up")}
        accessibilityLabel="Move up"
        style={({ pressed }) => [
          styles.padButton,
          pressed && styles.padPressed,
        ]}
      >
        <Text style={styles.arrowText}>▲</Text>
      </Pressable>

      <View style={styles.middleRow}>
        <Pressable
          onPressIn={() => onDirectionChange("left")}
          accessibilityLabel="Move left"
          style={({ pressed }) => [
            styles.padButton,
            pressed && styles.padPressed,
          ]}
        >
          <Text style={styles.arrowText}>◀</Text>
        </Pressable>

        <Pressable
          onPressIn={() => onDirectionChange("right")}
          accessibilityLabel="Move right"
          style={({ pressed }) => [
            styles.padButton,
            pressed && styles.padPressed,
          ]}
        >
          <Text style={styles.arrowText}>▶</Text>
        </Pressable>
      </View>

      <Pressable
        onPressIn={() => onDirectionChange("down")}
        accessibilityLabel="Move down"
        style={({ pressed }) => [
          styles.padButton,
          pressed && styles.padPressed,
        ]}
      >
        <Text style={styles.arrowText}>▼</Text>
      </Pressable>
    </View>
  );
}
