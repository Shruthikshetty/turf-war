import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { hp, wp } from "@/utils";

export const MINIMAP_SIZE = Math.min(104, Math.max(82, wp(22)));

export const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    top: hp(11.6),
    right: wp(4),
    width: MINIMAP_SIZE,
    height: MINIMAP_SIZE,
    borderRadius: MINIMAP_SIZE / 2,
    padding: 2,
    backgroundColor: colors.overlay.dark,
    borderWidth: 1.5,
    borderColor: colors.border.main,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 8,
  },
  disc: {
    flex: 1,
    borderRadius: MINIMAP_SIZE / 2,
    backgroundColor: colors.surface.panel,
    overflow: "hidden",
  },
  cell: {
    position: "absolute",
    opacity: 0.78,
  },
  crosshairH: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "50%",
    height: 1,
    backgroundColor: colors.border.muted,
    opacity: 0.35,
  },
  crosshairV: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: "50%",
    width: 1,
    backgroundColor: colors.border.muted,
    opacity: 0.35,
  },
  dot: {
    position: "absolute",
  },
});
