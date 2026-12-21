import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { useEffectsEnabled } from "./useEffectsEnabled";
import "./premium-motion.css";

// The supplied seam warp is adapted to an SVG clipping boundary. Works without
// WebGL, Three.js or animated-texture; static images retain their native colors.
export default function BeforeAfter({
  image,
  imageB,
  labelA,
  labelB,
  label,
  errorLabel = "Image unavailable",
}: {
  image: string;
  imageB: string;
  labelA: string;
  labelB: string;
  label: string;
  errorLabel?: string;
}) {
  const id = `liquid-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [split, setSplit] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const failed = failedSource === image || failedSource === imageB;
  const range = useRef<HTMLInputElement>(null);
  const enabled = useEffectsEnabled();
  const x = split / 100;
  const amplitude = enabled && dragging && split > 1 && split < 99 ? 0.008 : 0;
  const points = Array.from({ length: 41 }, (_, i) => {
    const y = i / 40;
    return `${x + Math.sin(y * Math.PI * 6 + x * 12) * Math.sin(y * Math.PI) * amplitude},${y}`;
  });
  const edge = `M${points.join(" L")}`;
  const update = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width)
      setSplit(
        Math.round(
          Math.max(
            0,
            Math.min(100, ((e.clientX - rect.left) / rect.width) * 100),
          ),
        ),
      );
  };
  return (
    <figure className="premium-compare">
      <figcaption>
        {labelA} / {labelB}
      </figcaption>
      <div
        className="premium-compare-stage"
        id={`${id}-stage`}
        style={{ "--compare-split": `${split}%` } as CSSProperties}
        onPointerDown={(e) => {
          if (failed || !e.isPrimary || e.button !== 0) return;
          // Prevent the stage's default mouse focus from undoing slider focus.
          // Touch keeps native vertical scrolling through touch-action: pan-y.
          if (e.pointerType === "mouse") e.preventDefault();
          range.current?.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          update(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) update(e);
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
          setDragging(false);
        }}
        onLostPointerCapture={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <svg className="premium-filter" aria-hidden="true" focusable="false">
          <defs>
            <clipPath id={id} clipPathUnits="objectBoundingBox">
              <path d={`M0,0 L${points.join(" L")} L0,1 Z`} />
            </clipPath>
          </defs>
        </svg>
        {failed ? (
          <p role="status">
            {labelA} / {labelB}: {errorLabel}
          </p>
        ) : (
          <>
            <img
              src={imageB}
              alt={labelB}
              draggable={false}
              onError={() => setFailedSource(imageB)}
            />
            <img
              src={image}
              alt={labelA}
              draggable={false}
              style={{
                clipPath: enabled
                  ? `url(#${id})`
                  : `inset(0 ${100 - split}% 0 0)`,
              }}
              onError={() => setFailedSource(image)}
            />
            <svg
              className="premium-compare-edge"
              viewBox="0 0 1 1"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d={edge} vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="premium-compare-handle" aria-hidden="true">
              ‹ ›
            </span>
          </>
        )}
      </div>
      <label className="premium-compare-control">
        <span>{label}</span>
        <input
          ref={range}
          type="range"
          aria-controls={`${id}-stage`}
          disabled={failed}
          min="0"
          max="100"
          step="1"
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-valuetext={`${labelA} ${split}%, ${labelB} ${100 - split}%`}
        />
      </label>
    </figure>
  );
}
