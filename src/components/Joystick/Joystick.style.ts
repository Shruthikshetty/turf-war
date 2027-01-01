import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { hp, rf, wp } from "@/utils";

export const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: hp(3.8),
    alignSelf: "center",
    alignItems: "center",
    gap: wp(1.5),
  },
  middleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: wp(12),
  },
  padButton: {
    width: wp(13.5),
    height: wp(13.5),
    borderRadius: wp(4),
    backgroundColor: colors.surface.main,
    borderWidth: 1.5,
    borderColor: colors.border.main,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.9,
  },
  padPressed: {
    backgroundColor: colors.surface.active,
    borderColor: colors.secondary,
    transform: [{ scale: 0.94 }],
  },
  arrowText: {
    fontSize: rf(18),
    fontWeight: "900",
    color: colors.text.primary,
  },
});
