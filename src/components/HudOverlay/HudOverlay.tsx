import { View } from "react-native";
import { styles } from "./HudOverlay.style";

export function HudOverlay() {
  return <View style={styles.container} pointerEvents="box-none" />;
}
