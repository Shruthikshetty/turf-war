import { Dimensions, PixelRatio } from "react-native";

/**
 * Responsive sizing helpers (percentage width/height + scaled font size).
 * Drop-in compatible API with `react-native-responsive-screen` (`wp`, `hp`).
 */
export function wp(widthPercent: number): number {
  const screenWidth = Dimensions.get("window").width;
  return PixelRatio.roundToNearestPixel((screenWidth * widthPercent) / 100);
}

export function hp(heightPercent: number): number {
  const screenHeight = Dimensions.get("window").height;
  return PixelRatio.roundToNearestPixel((screenHeight * heightPercent) / 100);
}

/** Scales a font size proportionally against a 375px base screen width. */
export function rf(size: number): number {
  const screenWidth = Dimensions.get("window").width;
  const scale = screenWidth / 375;
  return Math.round(PixelRatio.roundToNearestPixel(size * scale));
}
