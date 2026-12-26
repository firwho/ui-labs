import { useCatalogStore, watchCatalogRecovery } from "./store/catalogStore";
import { useEffect, useRef } from "react";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from "framer-motion";
import { useUIStore } from "./store/uiStore";
import Sidebar from "./components/Sidebar";
import TitleBar from "./components/TauriTitleBar";
import { useShellStore } from "./store/shellStore";
import TopNav from "./components/TopNav";
import CreatorPage from "./pages/CreatorPage";
import BuildPage from "./pages/BuildPage";
import MyBuildsPage from "./pages/MyBuildsPage";
import HomePage from "./pages/HomePage";
import GamesPage from "./pages/LibraryPage";
import WeakAurasPage from "./pages/WeakAurasPage";
import UIPacksPage from "./pages/UIPacksPage";
import DetailsPage from "./pages/DetailsPage";
import DownloadsPage from "./pages/DownloadsPage";
import NewsPage from "./pages/NewsPage";
import AccountPage from "./pages/AccountPage";
import SettingsPage from "./pages/SettingsPage";
import ProfilesPage from "./pages/ProfilesPage";
import AuraProfilesPage from "./pages/AuraProfilesPage";
import { usePackageStore } from "./store/packageStore";
import { canOpenPage } from "./lib/shortcuts";

const pageComponents = {
  home: HomePage,
  myBuilds: MyBuildsPage,
  build: BuildPage,
  creator: CreatorPage,
  games: GamesPage,
  weakauras: WeakAurasPage,
  uipacks: UIPacksPage,
  details: DetailsPage,
  downloads: DownloadsPage,
  news: NewsPage,
  account: AccountPage,
  settings: SettingsPage,
  profiles: ProfilesPage,
  auras: AuraProfilesPage,
} as const;

function restoreCreatorOrigin(node: HTMLDivElement | null) {
  if (!node) return;
  const { restorePosition } = useCatalogStore.getState();
  if (restorePosition) {
    node.closest("main")?.scrollTo({ top: restorePosition });
    useCatalogStore.setState({ restorePosition: 0 });
  }
}

function App() {
  const creatorId = useCatalogStore((s) => s.creatorId);

  const sidebarCollapsed = useShellStore((state) => state.sidebarCollapsed);
  const activePage = useUIStore((state) => state.activePage);
  const pageKey =
    activePage === "creator" ? "creator-" + creatorId : activePage;
  const hasSubscription = useUIStore(
    (state) => state.profile.verified && state.profile.subscribed,
  );
  useEffect(() => watchCatalogRecovery(window), []);
  const refreshAuth = useUIStore((state) => state.refreshAuth);
  const setActivePage = useUIStore((state) => state.setActivePage);
  const PageComponent = pageComponents[activePage];
  const contentRef = useRef<HTMLElement>(null);
  const animations = useUIStore((state) => state.animations);
  const reducedMotion = useReducedMotion();
  const motionEnabled = animations && !reducedMotion;
  useEffect(() => {
    document.documentElement.dataset.motion = motionEnabled ? "on" : "off";
  }, [motionEnabled]);

  useEffect(() => {
    if (!hasSubscription)
      usePackageStore.setState({ packages: [], ready: false });
  }, [hasSubscription]);

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    const poll = async () => {
      await usePackageStore.getState().poll();
      if (!stopped) timer = window.setTimeout(poll, 1000);
    };
    void poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [pageKey]);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const poll = async () => {
      await refreshAuth();
      if (!cancelled) timer = window.setTimeout(poll, 2000);
    };
    const reconnect = () => {
      void refreshAuth(true);
    };
    window.addEventListener("online", reconnect);
    void poll();
    return () => {
      window.removeEventListener("online", reconnect);
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [refreshAuth]);

  useEffect(() => {
    if (!canOpenPage(activePage, hasSubscription)) setActivePage("account");
  }, [hasSubscription, activePage, setActivePage]);

  return (
    <MotionConfig reducedMotion={motionEnabled ? "user" : "always"}>
      <div
        data-motion={motionEnabled ? "on" : "off"}
        className="app-shell h-screen max-h-screen overflow-hidden text-text"
      >
        <div className="relative z-10 flex h-full min-h-0 flex-col overflow-hidden">
          <TitleBar />
          <div
            data-collapsed={sidebarCollapsed}
            className="workspace-layout flex min-h-0 flex-1 overflow-hidden"
          >
            <Sidebar />
            <div className="workspace-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              <TopNav />
              <main
                ref={contentRef}
                className="launcher-content min-h-0 flex-1 overflow-y-auto"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={pageKey}
                    ref={restoreCreatorOrigin}
                    initial={false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: motionEnabled ? 0.2 : 0,
                      ease: "easeOut",
                    }}
                    className="page-view flex min-h-full flex-col overflow-visible"
                  >
                    <PageComponent />
                  </motion.div>
                </AnimatePresence>
              </main>
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}

export default App;
