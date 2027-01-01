import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { hp, rf, wp } from "@/utils";

export const styles = StyleSheet.create({
  modesSection: {
    gap: hp(1),
    zIndex: 5,
  },
  modeCardActive: {
    flexDirection: "row",
    alignItems: "center",
    gap: wp(3.2),
    backgroundColor: colors.surface.active,
    borderRadius: wp(4.5),
    borderWidth: 2,
    borderColor: colors.secondary,
    paddingHorizontal: wp(3.5),
    paddingVertical: hp(1.25),
    shadowColor: colors.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  modeArenaPreview: {
    width: wp(13),
    height: wp(13),
    borderRadius: wp(3.5),
    backgroundColor: colors.surface.panel,
    borderWidth: 1,
    borderColor: colors.border.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  modeArenaCircle: {
    width: wp(9.5),
    height: wp(9.5),
    borderRadius: wp(4.75),
    overflow: "hidden",
    backgroundColor: colors.surface.disabled,
    flexDirection: "row",
    borderWidth: 1.5,
    borderColor: colors.border.white,
  },
  modeArenaBlue: {
    flex: 1,
  },
  modeArenaRed: {
    flex: 1,
    backgroundColor: colors.danger.main,
  },
  modeCardBody: {
    flex: 1,
    gap: hp(0.35),
  },
  modeTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modeCardTitle: {
    fontSize: rf(16),
    fontWeight: "900",
    color: colors.white,
  },
  sizeToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: wp(1.2),
    backgroundColor: colors.surface.panel,
    borderRadius: wp(4),
    padding: 2,
    borderWidth: 1,
    borderColor: colors.border.muted,
  },
  sizePill: {
    paddingHorizontal: wp(2.2),
    paddingVertical: hp(0.25),
    borderRadius: wp(3.5),
  },
  sizePillActive: {
    backgroundColor: colors.secondary,
  },
  sizePillText: {
    fontSize: rf(9.5),
    fontWeight: "900",
    color: colors.text.muted,
    letterSpacing: 0.4,
  },
  sizePillTextActive: {
    color: colors.ink,
  },
  modeCardMeta: {
    fontSize: rf(11.5),
    fontWeight: "600",
    color: colors.text.secondary,
  },
  onlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: wp(2),
    paddingVertical: hp(0.85),
    paddingHorizontal: wp(4),
    borderRadius: wp(8),
    backgroundColor: colors.surface.main,
    borderWidth: 1,
    borderColor: colors.border.muted,
  },
  onlineBannerPressed: {
    opacity: 0.78,
  },
  onlineLockIcon: {
    fontSize: rf(12.5),
    opacity: 0.85,
  },
  onlineBannerText: {
    fontSize: rf(12),
    fontWeight: "700",
    color: colors.text.muted,
    letterSpacing: 0.3,
  },
});
