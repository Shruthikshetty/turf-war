import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { hp, rf, wp } from "@/utils";

export const styles = StyleSheet.create({
  section: {
    gap: hp(0.65),
    zIndex: 5,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: wp(0.5),
  },
  sectionTitle: {
    fontSize: rf(10.5),
    fontWeight: "900",
    color: colors.text.secondary,
    letterSpacing: 1.1,
  },
  sectionHint: {
    fontSize: rf(10),
    fontWeight: "700",
    color: colors.text.muted,
  },
  scrollRow: {
    gap: wp(2.4),
    paddingVertical: hp(0.2),
  },
  card: {
    width: wp(22),
    alignItems: "center",
    paddingVertical: hp(0.85),
    paddingHorizontal: wp(1.6),
    borderRadius: wp(3.8),
    backgroundColor: colors.surface.main,
    borderWidth: 1.5,
    borderColor: colors.border.main,
    gap: hp(0.45),
  },
  cardLocked: {
    opacity: 0.6,
  },
  cardSelected: {
    backgroundColor: colors.surface.active,
    borderWidth: 2,
    opacity: 1,
  },
  cardPressed: {
    transform: [{ scale: 0.96 }],
  },
  previewWrap: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    overflow: "hidden",
  },
  lockOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.overlay.dark,
    alignItems: "center",
    justifyContent: "center",
  },
  lockIcon: {
    fontSize: rf(12),
  },
  mapName: {
    fontSize: rf(11),
    fontWeight: "800",
    color: colors.text.primary,
  },
  badgeText: {
    fontSize: rf(8.5),
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  lockLevelText: {
    fontSize: rf(9),
    fontWeight: "800",
    color: colors.accent,
  },
  unlockedText: {
    fontSize: rf(8.5),
    fontWeight: "700",
    color: colors.text.muted,
  },
});
