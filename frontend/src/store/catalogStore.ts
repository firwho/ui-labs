import type { PageKey } from "../types";
import { defaults, type Filters } from "../data/catalogFilters";
import { create } from "zustand";
import {
  sampleBuilds,
  type CatalogBuild,
  type Creator,
} from "../data/storefront";
import { API_BASE_URL, loadV1Catalog } from "../lib/v1Api";

// In-memory navigation only. Keep the catalog filters while viewing a build.
type Location = {
  source: "home" | "weakauras" | "myBuilds" | "creator";
  selected: CatalogBuild;
  creatorId: string;
  scrollTop: number;
};
type Entry = Location & { page: PageKey; position: number };
export const useCatalogStore = create<
  Location & {
    trail: Entry[];
    restorePosition: number;
    filters: Filters;
    expanded: boolean;
    query: string;
    edition: string;
    liveCreators: Creator[] | null;
    liveBuilds: CatalogBuild[] | null;
    liveLoaded: boolean;
  }
>(() => ({
  source: "home",
  creatorId: "",
  trail: [],
  restorePosition: 0,
  filters: defaults,
  expanded: false,
  query: "",
  edition: "all",
  selected: sampleBuilds[0],
  scrollTop: 0,
  liveCreators: null,
  liveBuilds: null,
  liveLoaded: false,
}));

let liveLoadPromise: Promise<void> | null = null;
export async function loadLiveCatalog(): Promise<void> {
  if (!API_BASE_URL || useCatalogStore.getState().liveLoaded) return;
  if (liveLoadPromise) return liveLoadPromise;
  liveLoadPromise = (async () => {
    const result = await loadV1Catalog();
    if (result.live) {
      useCatalogStore.setState({
        liveCreators: result.creators,
        liveBuilds: result.builds,
        liveLoaded: true,
      });
    }
  })().finally(() => {
    liveLoadPromise = null;
  });
  return liveLoadPromise;
}

// Retry reads only. A network change must never resubmit a redemption or install.
export function watchCatalogRecovery(target: EventTarget) {
  let stopped = false;
  let delay = 5000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const retry = async () => {
    clearTimeout(timer);
    await loadLiveCatalog();
    clearTimeout(timer);
    if (stopped || useCatalogStore.getState().liveLoaded) return;
    timer = setTimeout(retry, delay);
    delay = Math.min(delay * 2, 60000);
  };
  const online = () => {
    delay = 5000;
    void retry();
  };
  target.addEventListener("online", online);
  void retry();
  return () => {
    stopped = true;
    clearTimeout(timer);
    target.removeEventListener("online", online);
  };
}

export function setFilters(patch: Partial<Filters>) {
  useCatalogStore.setState((s) => ({
    filters: { ...s.filters, ...patch },
    scrollTop: 0,
  }));
}
export function resetCatalog() {
  useCatalogStore.setState({
    query: "",
    edition: "all",
    filters: defaults,
    scrollTop: 0,
  });
}
export function selectCreator(name: string) {
  useCatalogStore.setState({
    query: "",
    edition: "all",
    filters: { ...defaults, creators: [name] },
    scrollTop: 0,
    source: "home",
  });
}

export function openCreator(id: string, page: PageKey, position = 0): PageKey {
  const { creatorId, source, selected, scrollTop, trail } =
    useCatalogStore.getState();
  if (page === "creator" && creatorId === id) return page;
  const previous =
    page === "creator" || (page === "build" && source === "creator")
      ? trail
      : [];
  useCatalogStore.setState({
    creatorId: id,
    scrollTop: 0,
    restorePosition: 0,
    trail: [
      ...previous,
      { page, creatorId, source, selected, scrollTop, position },
    ],
  });
  return "creator";
}
export function backFromCreator(): PageKey {
  const { trail } = useCatalogStore.getState();
  const last = trail[trail.length - 1];
  if (!last) return "home";
  const { page, position, ...location } = last;
  useCatalogStore.setState({
    ...location,
    restorePosition: position,
    trail: trail.slice(0, -1),
  });
  return page;
}
