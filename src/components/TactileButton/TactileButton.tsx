import { useState } from "react";
import {
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { styles } from "./TactileButton.style";

interface TactileButtonProps {
  label: string;
  onPress: () => void;
  badgeLabel?: string;
  showHighlight?: boolean;
  size?: "md" | "lg";
  style?: StyleProp<ViewStyle>;
  topStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

/**
 * 3D tactile primary button with a raised top face, darker base lip,
 * and optional glossy highlight + top-right corner badge.
 */
export function TactileButton({
  label,
  onPress,
  badgeLabel,
  showHighlight = false,
  size = "md",
  style,
  topStyle,
  textStyle,
  accessibilityLabel,
}: TactileButtonProps) {
  const [isPressed, setIsPressed] = useState(false);
  const isLarge = size === "lg";

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.base,
        isLarge ? styles.baseLarge : styles.baseMedium,
        isPressed && (isLarge ? styles.baseLargePressed : styles.baseMediumPressed),
        style,
      ]}
    >
      <View
        style={[
          styles.top,
          isLarge ? styles.topLarge : styles.topMedium,
          isPressed && styles.topPressed,
          topStyle,
        ]}
      >
        {showHighlight ? <View style={styles.highlight} /> : null}
        {badgeLabel ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeLabel}</Text>
          </View>
        ) : null}
        <Text
          style={[
            styles.text,
            isLarge ? styles.textLarge : styles.textMedium,
            textStyle,
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
