import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { hp, rf } from "@/utils";

export const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: hp(15),
    left: 0,
    right: 0,
    alignItems: "center",
    gap: hp(0.6),
  },
  calloutWrap: {
    alignItems: "center",
    gap: hp(0.25),
  },
  calloutText: {
    fontSize: rf(22),
    fontWeight: "900",
    color: colors.accent,
    letterSpacing: 1.2,
    textShadowColor: "rgba(15, 23, 42, 0.9)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  calloutDanger: {
    color: "#FB7185",
  },
  calloutCyan: {
    color: "#38BDF8",
  },
  coinText: {
    fontSize: rf(16),
    fontWeight: "900",
    color: colors.accent,
    textShadowColor: "rgba(15, 23, 42, 0.85)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
});
