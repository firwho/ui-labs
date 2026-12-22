import { creators as authors } from "../data/storefront";
import { useCatalogStore } from "./catalogStore";
import { useShellStore } from "./shellStore";
export const creators = authors.map((a) => a.name);
export function useFavoriteCreators() {
  const liveCreators = useCatalogStore((s) => s.liveCreators);
  const activeCreators = (liveCreators ?? authors).map((a) => a.name);
  const saved = useShellStore((s) => s.favoriteCreators);
  const setFavorites = useShellStore((s) => s.setFavoriteCreators);
  const known = activeCreators.filter((name) => saved?.includes(name));
  const favorites =
    saved && (!saved.length || known.length) ? known : activeCreators;
  function change(name: string, checked: boolean) {
    const next = activeCreators.filter((c) =>
      c === name ? checked : favorites.includes(c),
    );
    setFavorites(next);
  }
  return { creators: activeCreators, favorites, change };
}
