import {
  Image,
  Text,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { styles } from "./CharacterAvatar.style";

interface CharacterAvatarProps {
  name: string;
  previewImage?: ImageSourcePropType | null;
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
  fallbackTextStyle?: StyleProp<TextStyle>;
  fallbackContainerStyle?: StyleProp<ViewStyle>;
}

/**
 * Displays a character's preview image when available, otherwise falls back
 * to the uppercase initial letter inside a styled container.
 */
export function CharacterAvatar({
  name,
  previewImage,
  backgroundColor,
  style,
  fallbackTextStyle,
  fallbackContainerStyle,
}: CharacterAvatarProps) {
  return (
    <View style={[styles.container, backgroundColor ? { backgroundColor } : null, style]}>
      {previewImage ? (
        <Image source={previewImage} style={styles.image} resizeMode="cover" />
      ) : fallbackContainerStyle ? (
        <View style={[styles.fallbackBox, fallbackContainerStyle]}>
          <Text style={[styles.fallbackText, fallbackTextStyle]}>
            {name.charAt(0).toUpperCase()}
          </Text>
        </View>
      ) : (
        <Text style={[styles.fallbackText, fallbackTextStyle]}>
          {name.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}
