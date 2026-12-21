import { creators as authors } from "../data/storefront";
import { useShellStore } from "./shellStore";
export const creators = authors.map((a) => a.name);
export function useFavoriteCreators() {
  const saved = useShellStore((s) => s.favoriteCreators);
  const setFavorites = useShellStore((s) => s.setFavoriteCreators);
  const known = creators.filter((name) => saved?.includes(name));
  const favorites = saved && (!saved.length || known.length) ? known : creators;
  function change(name: (typeof creators)[number], checked: boolean) {
    const next = creators.filter((c) =>
      c === name ? checked : favorites.includes(c),
    );
    setFavorites(next);
  }
  return { favorites, change };
}
