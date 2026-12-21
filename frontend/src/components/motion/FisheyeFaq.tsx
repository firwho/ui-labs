import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useEffectsEnabled } from "./useEffectsEnabled";
import "./premium-motion.css";

type Item = { id: string; question: string; answer: ReactNode };
function FaqRow({
  item,
  pointer,
  enabled,
  active,
  toggle,
}: {
  item: Item;
  pointer: MotionValue<number>;
  enabled: boolean;
  active: boolean;
  toggle: () => void;
}) {
  const id = useId();
  const ref = useRef<HTMLButtonElement>(null);
  const center = useRef(Infinity);
  // Opening an earlier row moves this button without resizing it.
  useLayoutEffect(() => {
    const rect = ref.current?.getBoundingClientRect();
    center.current = rect ? rect.top + rect.height / 2 : Infinity;
  });
  useEffect(() => {
    const measure = () => {
      const rect = ref.current?.getBoundingClientRect();
      center.current = rect ? rect.top + rect.height / 2 : Infinity;
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (ref.current) observer.observe(ref.current);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, []);
  const target = useTransform(
    pointer,
    (y) => 1 + Math.max(0, 1 - Math.abs(y - center.current) / 110) * 0.025,
  );
  const scale = useSpring(target, { stiffness: 260, damping: 26, mass: 0.6 });
  return (
    <div
      className="premium-faq-row"
      onKeyDown={(e) => {
        if (e.key === "Escape" && active) {
          e.preventDefault();
          toggle();
          ref.current?.focus();
        }
      }}
    >
      <button
        ref={ref}
        type="button"
        id={`${id}-question`}
        aria-controls={`${id}-answer`}
        aria-expanded={active}
        onClick={toggle}
      >
        <motion.span
          style={{ scale: enabled ? scale : 1, transformOrigin: "left center" }}
        >
          {item.question}
        </motion.span>
        <motion.span
          aria-hidden="true"
          animate={{ rotate: active ? 45 : 0 }}
          transition={{ duration: enabled ? 0.18 : 0 }}
        >
          +
        </motion.span>
      </button>
      <div
        hidden={!active}
        id={`${id}-answer`}
        role="region"
        aria-labelledby={`${id}-question`}
      >
        {active && (
          <motion.div
            className="premium-faq-answer"
            initial={{ y: enabled ? -5 : 0, opacity: enabled ? 0 : 1 }}
            animate={{ y: 0, opacity: 1 }}
            transition={
              enabled
                ? { type: "spring", stiffness: 260, damping: 32 }
                : { duration: 0 }
            }
          >
            <div>{item.answer}</div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

export default function FisheyeFaq({ items }: { items: Item[] }) {
  const enabled = useEffectsEnabled();
  const pointer = useMotionValue(-9999);
  const [active, setActive] = useState<string | null>(null);
  return (
    <div
      className="premium-faq"
      onKeyDown={(e) => {
        const target = e.target;
        if (
          !(target instanceof HTMLButtonElement) ||
          !target.parentElement?.classList.contains("premium-faq-row")
        )
          return;
        const buttons = Array.from(
          e.currentTarget.querySelectorAll<HTMLButtonElement>(
            ".premium-faq-row > button",
          ),
        );
        const index = buttons.indexOf(target);
        const next =
          e.key === "ArrowDown"
            ? (index + 1) % buttons.length
            : e.key === "ArrowUp"
              ? (index - 1 + buttons.length) % buttons.length
              : e.key === "Home"
                ? 0
                : e.key === "End"
                  ? buttons.length - 1
                  : null;
        if (next !== null) {
          e.preventDefault();
          buttons[next]?.focus();
        }
      }}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse") pointer.set(e.clientY);
      }}
      onPointerLeave={() => pointer.set(-9999)}
      onFocusCapture={(e) => {
        const rect = e.target.getBoundingClientRect();
        pointer.set(rect.top + rect.height / 2);
      }}
      onBlurCapture={() => pointer.set(-9999)}
    >
      {items.map((item) => (
        <FaqRow
          key={item.id}
          item={item}
          pointer={pointer}
          enabled={enabled}
          active={active === item.id}
          toggle={() =>
            setActive((value) => (value === item.id ? null : item.id))
          }
        />
      ))}
    </div>
  );
}
