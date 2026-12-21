import { useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Modal } from "./ui";
import type { AuraPreview } from "../data/auraPreviews";

export default function AuraPreviewGallery({
  items,
  selectedId,
  onSelect,
  label,
  ru,
}: {
  items: AuraPreview[];
  selectedId: string;
  onSelect: (id: string) => void;
  label: string;
  ru: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [playAnimation, setPlayAnimation] = useState(false);
  const reducedMotion = useReducedMotion();
  const selected = items.find((item) => item.id === selectedId);
  const paused =
    selected?.src.split("?")[0].endsWith(".gif") &&
    reducedMotion &&
    !playAnimation;
  return (
    <section
      className="aura-gallery"
      aria-label={ru ? "Предпросмотр набора" : "Collection preview"}
    >
      <div className="aura-gallery-heading">
        <div>
          <h2>{label}</h2>
        </div>
        <span>{selected?.label ?? (ru ? "Скоро" : "Coming soon")}</span>
      </div>
      {selected ? (
        paused ? (
          <div className="aura-preview-empty">
            <p>
              {ru
                ? "Анимация приостановлена по настройкам уменьшения движения."
                : "Animation is paused to respect reduced motion."}
            </p>
            <button
              className="hub-button"
              onClick={() => setPlayAnimation(true)}
            >
              {ru ? "Воспроизвести GIF" : "Play GIF"}
            </button>
          </div>
        ) : (
          <button
            className="aura-preview-stage"
            onClick={() => setExpanded(true)}
            aria-label={
              ru ? `Увеличить: ${selected.label}` : `Enlarge: ${selected.label}`
            }
          >
            <img
              key={selected.src}
              src={selected.src}
              alt={`${label} - ${selected.label}`}
            />
            <span>{ru ? "Нажмите, чтобы увеличить" : "Click to enlarge"}</span>
          </button>
        )
      ) : (
        <div className="aura-preview-empty">
          <h3>{ru ? "Предпросмотр пока не добавлен" : "No preview yet"}</h3>
          <p>
            {ru
              ? "Скриншоты появятся здесь после добавления материалов для выбранной версии и специализации."
              : "Screenshots will appear here when media is added for this edition and specialization."}
          </p>
        </div>
      )}
      {items.length > 0 && (
        <div
          className="aura-preview-thumbnails"
          role="group"
          aria-label={ru ? "Скриншоты" : "Screenshots"}
        >
          {items.map((item) => (
            <button
              key={item.id}
              aria-pressed={selected?.id === item.id}
              onClick={() => onSelect(item.id)}
            >
              {reducedMotion && item.src.split("?")[0].endsWith(".gif") ? (
                <span className="aura-preview-gif-placeholder">GIF</span>
              ) : (
                <img src={item.src} alt="" loading="lazy" />
              )}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
      <Modal
        open={expanded && !!selected}
        onOpenChange={setExpanded}
        title={`${label} - ${selected?.label ?? ""}`}
      >
        <div className="aura-preview-full">
          {selected && (
            <img src={selected.src} alt={`${label} - ${selected.label}`} />
          )}
        </div>
      </Modal>
    </section>
  );
}
