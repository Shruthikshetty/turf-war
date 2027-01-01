import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { rf } from "@/utils";

export const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  },
  badge: {
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontSize: rf(78),
    fontWeight: "900",
    color: colors.white,
    letterSpacing: 3,
    textShadowColor: "rgba(56, 189, 248, 0.85)",
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 18,
  },
  goText: {
    color: "#FACC15",
    fontSize: rf(86),
    textShadowColor: "rgba(250, 204, 21, 0.85)",
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 22,
  },
});
