import { useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { Icon } from "./Icon";
import { Modal } from "./ui";
import type { AuraPreview } from "../data/auraPreviews";

export default function AuraPreviewGallery({
  items,
  selectedId,
  onSelect,
  label,
  ru,
  subtitle,
  classIconSrc,
  backdropArt,
  headerExtra,
}: {
  items: AuraPreview[];
  selectedId: string;
  onSelect: (id: string) => void;
  label: string;
  ru: boolean;
  subtitle?: string;
  classIconSrc?: string;
  backdropArt?: string;
  headerExtra?: ReactNode;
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
      className="wa-gallery"
      aria-label={ru ? "Предпросмотр набора" : "Collection preview"}
    >
      <div className="wa-gallery-head">
        <div className="wa-gallery-title">
          {classIconSrc && (
            <img src={classIconSrc} alt="" width={26} height={26} />
          )}
          <div>
            <h2>{label}</h2>
            {subtitle && <span>{subtitle}</span>}
          </div>
        </div>
        <div className="wa-gallery-actions">
          <span className="wa-pill">
            {selected?.label ?? (ru ? "Нет скриншотов" : "No screenshots")}
          </span>
          {headerExtra}
        </div>
      </div>
      {selected ? (
        paused ? (
          <div className="wa-empty">
            {backdropArt && (
              <img
                className="wa-empty-art"
                src={backdropArt}
                alt=""
                aria-hidden="true"
              />
            )}
            <p>
              {ru
                ? "Анимация приостановлена по настройкам уменьшения движения."
                : "Animation is paused to respect reduced motion."}
            </p>
            <button
              className="wa-btn-secondary"
              onClick={() => setPlayAnimation(true)}
            >
              {ru ? "Воспроизвести GIF" : "Play GIF"}
            </button>
          </div>
        ) : (
          <button
            className="wa-stage"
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
            <span className="wa-stage-zoom">
              <Icon name="Maximize2" size={14} />
              <span>{ru ? "Увеличить" : "Enlarge"}</span>
            </span>
          </button>
        )
      ) : (
        <div className="wa-empty">
          {backdropArt && (
            <img
              className="wa-empty-art"
              src={backdropArt}
              alt=""
              aria-hidden="true"
            />
          )}
          <span className="wa-empty-icon">
            <Icon name="Sparkles" size={20} />
          </span>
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
          className="wa-thumbs"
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
                <span className="wa-thumb-gif">GIF</span>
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
        <div className="wa-preview-full">
          {selected && (
            <img src={selected.src} alt={`${label} - ${selected.label}`} />
          )}
        </div>
      </Modal>
    </section>
  );
}
