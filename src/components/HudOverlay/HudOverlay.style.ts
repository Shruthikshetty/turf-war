import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { hp, rf, wp } from "@/utils";

export const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: hp(5.5),
    left: wp(4),
    right: wp(4),
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  leftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: wp(2.5),
  },
  backButton: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(3),
    backgroundColor: colors.surface.main,
    borderWidth: 1,
    borderColor: colors.border.main,
    alignItems: "center",
    justifyContent: "center",
  },
  backIcon: {
    fontSize: rf(18),
    fontWeight: "800",
    color: colors.text.primary,
  },
  scorePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: wp(2),
    paddingVertical: hp(0.9),
    paddingHorizontal: wp(3.8),
    borderRadius: wp(10),
    backgroundColor: colors.surface.main,
    borderWidth: 1,
    borderColor: colors.border.main,
  },
  colorDot: {
    width: wp(3.4),
    height: wp(3.4),
    borderRadius: wp(1.7),
  },
  percentText: {
    fontSize: rf(15),
    fontWeight: "900",
    color: colors.text.primary,
  },
  boardCard: {
    minWidth: wp(34),
    paddingVertical: hp(0.9),
    paddingHorizontal: wp(3.2),
    borderRadius: wp(3.5),
    backgroundColor: colors.surface.main,
    borderWidth: 1,
    borderColor: colors.border.main,
    gap: hp(0.45),
  },
  boardTitle: {
    fontSize: rf(10),
    fontWeight: "800",
    letterSpacing: 1.2,
    color: colors.text.muted,
  },
  boardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: wp(2),
  },
  boardName: {
    fontSize: rf(12),
    fontWeight: "700",
    color: colors.text.primary,
    maxWidth: wp(22),
  },
  boardPct: {
    fontSize: rf(12),
    fontWeight: "800",
    color: colors.secondary,
  },
});
