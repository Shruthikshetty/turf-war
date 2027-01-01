import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { hp, rf, wp } from "@/utils";

export const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.primary.dark,
  },
  baseDisabled: {
    backgroundColor: colors.ink,
  },
  baseMedium: {
    borderRadius: wp(12),
    paddingBottom: hp(0.65),
  },
  baseMediumPressed: {
    backgroundColor: colors.primary.deep,
    paddingBottom: 2,
    transform: [{ translateY: 2 }],
  },
  baseLarge: {
    width: wp(82),
    borderRadius: wp(5.5),
    paddingBottom: 9,
    shadowColor: colors.primary.main,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 12,
  },
  baseLargePressed: {
    backgroundColor: colors.primary.deep,
    paddingBottom: 3,
    transform: [{ translateY: 6 }],
  },
  top: {
    backgroundColor: colors.primary.main,
    borderTopWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  topMedium: {
    borderRadius: wp(12),
    borderTopColor: colors.primary.light,
    paddingVertical: hp(1.7),
  },
  topLarge: {
    borderRadius: wp(5.5),
    borderTopColor: colors.border.white,
    paddingVertical: hp(2.05),
  },
  topPressed: {
    backgroundColor: colors.primary.dark,
  },
  topDisabled: {
    backgroundColor: colors.surface.disabled,
    borderTopColor: colors.border.muted,
  },
  highlight: {
    position: "absolute",
    top: 3,
    left: wp(6),
    right: wp(6),
    height: hp(0.65),
    borderRadius: hp(0.4),
    backgroundColor: colors.overlay.light,
  },
  badge: {
    position: "absolute",
    top: hp(0.75),
    right: wp(3.5),
    paddingHorizontal: wp(2.2),
    paddingVertical: hp(0.22),
    borderRadius: wp(4),
    backgroundColor: colors.overlay.dark,
    borderWidth: 1,
    borderColor: colors.border.white,
  },
  badgeText: {
    fontSize: rf(9.5),
    fontWeight: "900",
    color: colors.white,
    letterSpacing: 0.3,
  },
  text: {
    fontWeight: "900",
    color: colors.white,
  },
  textMedium: {
    fontSize: rf(17),
    letterSpacing: 1.4,
  },
  textLarge: {
    fontSize: rf(23),
    letterSpacing: 1.8,
    textShadowColor: colors.overlay.dark,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
});
