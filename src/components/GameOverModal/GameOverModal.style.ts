import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { hp, rf, wp } from "@/utils";

export const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: wp(7),
    backgroundColor: "rgba(10, 8, 22, 0.72)",
  },
  card: {
    width: "100%",
    borderRadius: wp(6),
    backgroundColor: colors.surface.active,
    borderWidth: 1.5,
    borderColor: colors.border.main,
    padding: wp(6),
    alignItems: "center",
    gap: hp(1.8),
  },
  title: {
    fontSize: rf(28),
    fontWeight: "900",
    color: colors.accent,
    letterSpacing: 1.2,
  },
  statsRow: {
    flexDirection: "row",
    width: "100%",
    justifyContent: "space-around",
    paddingVertical: hp(1.4),
    borderRadius: wp(4),
    backgroundColor: colors.surface.input,
    borderWidth: 1,
    borderColor: colors.border.muted,
  },
  statItem: {
    alignItems: "center",
    gap: hp(0.3),
  },
  statLabel: {
    fontSize: rf(11),
    fontWeight: "700",
    color: colors.text.muted,
    letterSpacing: 1,
  },
  statValue: {
    fontSize: rf(22),
    fontWeight: "900",
    color: colors.text.primary,
  },
  playAgainOuter: {
    width: "100%",
    borderRadius: wp(10),
    backgroundColor: colors.primary.dark,
    paddingBottom: hp(0.6),
  },
  playAgainInner: {
    backgroundColor: colors.primary.main,
    borderRadius: wp(10),
    borderTopWidth: 2,
    borderTopColor: colors.primary.light,
    paddingVertical: hp(1.6),
    alignItems: "center",
  },
  playAgainText: {
    fontSize: rf(17),
    fontWeight: "900",
    letterSpacing: 1.2,
    color: colors.white,
  },
  lobbyButton: {
    width: "100%",
    paddingVertical: hp(1.3),
    borderRadius: wp(10),
    backgroundColor: colors.surface.main,
    borderWidth: 1,
    borderColor: colors.border.main,
    alignItems: "center",
  },
  lobbyText: {
    fontSize: rf(14),
    fontWeight: "700",
    color: colors.text.secondary,
  },
});
