import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { hp, rf, wp } from "@/utils";

export const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.main,
  },
  bgOrb: {
    position: "absolute",
    top: -hp(12),
    alignSelf: "center",
    width: wp(120),
    height: wp(120),
    borderRadius: wp(60),
    backgroundColor: colors.background.glowTop,
    opacity: 0.55,
  },
  container: {
    flex: 1,
    paddingHorizontal: wp(4.5),
    paddingTop: hp(1.2),
    paddingBottom: hp(2.4),
    gap: hp(1.4),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    width: wp(10.5),
    height: wp(10.5),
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
  headerTitle: {
    fontSize: rf(17),
    fontWeight: "900",
    letterSpacing: 1.5,
    color: colors.text.primary,
  },
  levelPill: {
    paddingHorizontal: wp(3),
    paddingVertical: hp(0.55),
    borderRadius: wp(6),
    backgroundColor: colors.surface.main,
    borderWidth: 1.2,
    borderColor: colors.secondary,
  },
  levelText: {
    fontSize: rf(12),
    fontWeight: "900",
    color: colors.secondary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: hp(2),
    paddingBottom: hp(1.5),
  },
  section: {
    gap: hp(0.9),
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: rf(11),
    fontWeight: "900",
    letterSpacing: 1.2,
    color: colors.text.secondary,
  },
  sectionHint: {
    fontSize: rf(10.5),
    fontWeight: "700",
    color: colors.text.muted,
  },
  modeRow: {
    flexDirection: "row",
    gap: wp(3),
  },
  modeCard: {
    flex: 1,
    backgroundColor: colors.surface.main,
    borderRadius: wp(4.2),
    borderWidth: 1.5,
    borderColor: colors.border.main,
    paddingVertical: hp(1.4),
    paddingHorizontal: wp(3),
    alignItems: "center",
    gap: hp(0.35),
  },
  modeCardActive: {
    backgroundColor: colors.surface.active,
    borderColor: colors.secondary,
    borderWidth: 2,
  },
  modeEmoji: {
    fontSize: rf(20),
  },
  modeTitle: {
    fontSize: rf(14.5),
    fontWeight: "900",
    color: colors.white,
  },
  modeSub: {
    fontSize: rf(10.5),
    fontWeight: "700",
    color: colors.text.muted,
  },
  mapList: {
    gap: hp(1),
  },
  mapCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: wp(3.2),
    backgroundColor: colors.surface.main,
    borderRadius: wp(4.2),
    borderWidth: 1.5,
    borderColor: colors.border.main,
    paddingHorizontal: wp(3.2),
    paddingVertical: hp(1.1),
  },
  mapCardLocked: {
    opacity: 0.62,
  },
  mapCardSelected: {
    backgroundColor: colors.surface.active,
    borderWidth: 2,
    opacity: 1,
  },
  cardPressed: {
    transform: [{ scale: 0.98 }],
  },
  previewBox: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  previewDisc: {
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  previewInner: {
    width: "76%",
    height: "76%",
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  previewRing: {
    width: "60%",
    height: "60%",
    borderRadius: 30,
    borderWidth: 1.5,
  },
  mapInfo: {
    flex: 1,
    gap: hp(0.25),
  },
  mapTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: wp(2),
  },
  mapName: {
    fontSize: rf(15.5),
    fontWeight: "900",
    color: colors.text.primary,
  },
  sizeChip: {
    paddingHorizontal: wp(1.8),
    paddingVertical: hp(0.18),
    borderRadius: wp(2.5),
    backgroundColor: colors.surface.panel,
    borderWidth: 1,
    borderColor: colors.border.muted,
  },
  sizeChipText: {
    fontSize: rf(9.5),
    fontWeight: "800",
    color: colors.text.secondary,
  },
  mapMeta: {
    fontSize: rf(11.5),
    fontWeight: "600",
    color: colors.text.muted,
  },
  lockPill: {
    paddingHorizontal: wp(2.4),
    paddingVertical: hp(0.45),
    borderRadius: wp(4),
    backgroundColor: colors.surface.panel,
    borderWidth: 1,
    borderColor: colors.gold.border,
  },
  lockPillText: {
    fontSize: rf(10.5),
    fontWeight: "800",
    color: colors.gold.text,
  },
  selectedDot: {
    width: wp(6.8),
    height: wp(6.8),
    borderRadius: wp(3.4),
    alignItems: "center",
    justifyContent: "center",
  },
  checkText: {
    fontSize: rf(12.5),
    fontWeight: "900",
    color: colors.ink,
  },
  modifierGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: wp(2.2),
  },
  modifierCard: {
    width: "48.5%",
    paddingVertical: hp(1.0),
    paddingHorizontal: wp(3),
    borderRadius: wp(3.5),
    backgroundColor: colors.surface.main,
    borderWidth: 1.5,
    borderColor: colors.border.muted,
    gap: hp(0.25),
  },
  modifierTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modifierEmoji: {
    fontSize: rf(16),
  },
  modifierBadge: {
    fontSize: rf(9),
    fontWeight: "900",
    letterSpacing: 0.6,
    color: colors.text.muted,
  },
  modifierTitle: {
    fontSize: rf(13.5),
    fontWeight: "900",
    color: colors.text.primary,
  },
  modifierDesc: {
    fontSize: rf(10.5),
    fontWeight: "600",
    color: colors.text.muted,
  },
  footer: {
    alignItems: "center",
  },
  startButton: {
    width: "100%",
  },
});
