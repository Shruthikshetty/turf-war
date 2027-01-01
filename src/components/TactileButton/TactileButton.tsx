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
  disabled?: boolean;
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
  disabled = false,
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
      disabled={disabled}
      onPressIn={() => !disabled && setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.base,
        isLarge ? styles.baseLarge : styles.baseMedium,
        disabled && styles.baseDisabled,
        !disabled &&
          isPressed &&
          (isLarge ? styles.baseLargePressed : styles.baseMediumPressed),
        style,
      ]}
    >
      <View
        style={[
          styles.top,
          isLarge ? styles.topLarge : styles.topMedium,
          disabled && styles.topDisabled,
          !disabled && isPressed && styles.topPressed,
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
