import {
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { hapticTap } from "@/utils";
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
 * Uses instant opacity feedback on press to avoid layout/navigation lag.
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
  const isLarge = size === "lg";

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => {
        if (!disabled) {
          hapticTap();
        }
      }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.base,
        isLarge ? styles.baseLarge : styles.baseMedium,
        disabled && styles.baseDisabled,
        !disabled && pressed && { opacity: 0.84 },
        style,
      ]}
    >
      <View
        style={[
          styles.top,
          isLarge ? styles.topLarge : styles.topMedium,
          disabled && styles.topDisabled,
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
