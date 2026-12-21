import { useSyncExternalStore } from "react";
import { useUIStore } from "../../store/uiStore";

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (notify: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};
const snapshot = () => window.matchMedia(query).matches;

export function useEffectsEnabled() {
  const animations = useUIStore((s) => s.animations);
  const reduced = useSyncExternalStore(subscribe, snapshot, () => true);
  return animations && !reduced;
}
