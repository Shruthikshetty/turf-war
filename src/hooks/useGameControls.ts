import { useCallback } from "react";
import type { Direction } from "@/types";

/**
 * Maps swipe deltas or joystick vectors to discrete 4-directional turns.
 */
export function useGameControls(onDirectionChange: (direction: Direction) => void) {
  const handleSwipe = useCallback(
    (translationX: number, translationY: number, threshold = 18) => {
      if (
        Math.abs(translationX) < threshold &&
        Math.abs(translationY) < threshold
      ) {
        return;
      }

      if (Math.abs(translationX) > Math.abs(translationY)) {
        onDirectionChange(translationX > 0 ? "right" : "left");
      } else {
        onDirectionChange(translationY > 0 ? "down" : "up");
      }
    },
    [onDirectionChange]
  );

  return { handleSwipe };
}
