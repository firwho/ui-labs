import { openCreator } from "../store/catalogStore";
import { useUIStore } from "../store/uiStore";
export function goToCreator(id: string) {
  const { activePage, setActivePage } = useUIStore.getState();
  setActivePage(
    openCreator(id, activePage, document.querySelector("main")?.scrollTop),
  );
}
