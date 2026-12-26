import { useEffect } from "react";
import BuildGrid from "../components/BuildGrid";
import { loadLiveCatalog, useCatalogStore } from "../store/catalogStore";
import { useUIStore } from "../store/uiStore";
import AuraProfilesPage from "./AuraProfilesPage";

export default function WeakAurasPage() {
  const ru = useUIStore((s) => s.language === "Русский");
  const selectedAuraGameId = useUIStore((s) => s.selectedAuraGameId);
  const liveBuilds = useCatalogStore((s) => s.liveBuilds);
  useEffect(() => {
    void loadLiveCatalog();
  }, []);

  const auraBuilds = (liveBuilds ?? []).filter((b) => b.kind === "aura");
  const filteredAuras = auraBuilds.filter(
    (b) =>
      !selectedAuraGameId ||
      b.supported.length === 0 ||
      b.supported.some((g) => g.id === selectedAuraGameId),
  );

  const creatorSection =
    filteredAuras.length > 0 ? (
      <section className="wa-creator-packs">
        <div className="storefront-summary">
          <span role="status">
            {ru
              ? "Наборы WeakAuras / CDM от креаторов"
              : "Creator WeakAuras / CDM packs"}{" "}
            · {filteredAuras.length}
          </span>
        </div>
        <BuildGrid results={filteredAuras} source="weakauras" />
      </section>
    ) : undefined;

  return <AuraProfilesPage creatorSection={creatorSection} />;
}
