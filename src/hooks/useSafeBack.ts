import { useCallback } from "react";
import { router, type Href } from "expo-router";

/**
 * Safely navigates back if history exists, otherwise replaces with a fallback route.
 */
export function useSafeBack(fallback: Href = "/" as Href) {
  return useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallback);
    }
  }, [fallback]);
}
