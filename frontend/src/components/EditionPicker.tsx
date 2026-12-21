import { games } from "../data/mockData";
import { useUIStore } from "../store/uiStore";
export default function EditionPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const ru = useUIStore((s) => s.language) === "Русский";
  return (
    <div
      className="install-editions"
      role="group"
      aria-label={ru ? "Версия игры" : "Game edition"}
    >
      {games.map((g) => (
        <button
          key={g.id}
          type="button"
          aria-pressed={value === g.id}
          onClick={() => onChange(g.id)}
        >
          <img src={g.icon} alt="" />
          <span>
            <strong>{g.title}</strong>
            <small>
              {g.id === "wrath-classic"
                ? "Private server"
                : g.id === "midnight"
                  ? "Retail"
                  : "Classic"}
            </small>
          </span>
        </button>
      ))}
    </div>
  );
}
