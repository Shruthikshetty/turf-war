import { StyleSheet } from "react-native";
import { colors } from "@/constants";
import { rf } from "@/utils";

export const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  fallbackBox: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackText: {
    fontSize: rf(16),
    fontWeight: "900",
    color: colors.ink,
  },
});
