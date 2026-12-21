import { motion } from "framer-motion";
import { useId, useState } from "react";
import { useEffectsEnabled } from "./useEffectsEnabled";
import "./premium-motion.css";

type Variant = "morph" | "slide-x" | "slide-y";

// Adapted from the supplied GooeyText: SVG blur/threshold, without GSAP or timers.
export default function GooeyText({
  textA,
  textB,
  variant = "morph",
}: {
  textA: string;
  textB: string;
  variant?: Variant;
}) {
  const id = `goo-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const enabled = useEffectsEnabled();
  const [active, setActive] = useState(false);
  const [hovered, setHovered] = useState(false);
  // Reduced motion removes the effect, never the ability to change the text.
  const shown = active || hovered;
  const axis = variant === "slide-x" ? "x" : "y";
  const offset = variant === "morph" ? 0 : variant === "slide-x" ? 8 : -5;
  const transition = {
    duration: enabled ? 0.8 : 0,
    ease: "easeInOut" as const,
  };
  return (
    <button
      type="button"
      className="premium-goo"
      aria-label={`${textA}. ${textB}`}
      aria-pressed={shown}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setHovered(false);
      }}
      onBlur={() => {
        setActive(false);
        setHovered(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setActive(false);
          setHovered(false);
        }
      }}
      onClick={() => setActive((value) => !value)}
    >
      <svg className="premium-filter" aria-hidden="true" focusable="false">
        <defs>
          <filter
            id={id}
            x="-20%"
            y="-50%"
            width="140%"
            height="200%"
            colorInterpolationFilters="sRGB"
          >
            <motion.feGaussianBlur
              in="SourceGraphic"
              result="blur"
              initial={false}
              animate={{ stdDeviation: enabled && shown ? [0, 1.5, 0] : 0 }}
              transition={transition}
            />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -7"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <span
        className="premium-goo-stack"
        aria-hidden="true"
        style={{ filter: enabled ? `url(#${id})` : "none" }}
      >
        <motion.span
          initial={false}
          animate={{ opacity: shown ? 0 : 1, [axis]: shown ? offset : 0 }}
          transition={transition}
        >
          {textA}
        </motion.span>
        <motion.span
          initial={false}
          animate={{ opacity: shown ? 1 : 0, [axis]: shown ? 0 : -offset }}
          transition={transition}
        >
          {textB}
        </motion.span>
      </span>
    </button>
  );
}

export const GooeyMorph = (props: { textA: string; textB: string }) => (
  <GooeyText {...props} variant="morph" />
);
export const GooeySlideX = (props: { textA: string; textB: string }) => (
  <GooeyText {...props} variant="slide-x" />
);
export const GooeySlideY = (props: { textA: string; textB: string }) => (
  <GooeyText {...props} variant="slide-y" />
);
