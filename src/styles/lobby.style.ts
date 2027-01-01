import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { hp, wp } from "@/utils";

export const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.main,
  },
  keyboardView: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: wp(4.5),
    paddingTop: hp(1.2),
    paddingBottom: hp(2.6),
    justifyContent: "space-between",
    gap: hp(1.4),
  },
  footer: {
    alignItems: "center",
    marginTop: hp(0.4),
    zIndex: 5,
  },
});
