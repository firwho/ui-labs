import { useMemo, useState } from "react";
import { games } from "../data/mockData";
import { auraClasses } from "../data/auraClasses";
import {
  creators as fallbackCreators,
  sampleBuilds,
} from "../data/storefront";
import {
  profileSpecs,
  type AddonMode,
  type Filters,
} from "../data/catalogFilters";
import {
  resetCatalog,
  setFilters,
  useCatalogStore,
} from "../store/catalogStore";
import { CreatorAvatar } from "./CreatorArt";
import { Icon } from "./Icon";
import "./catalog-filters.css";

type Option = [string, string];
type Field =
  | "role"
  | "classId"
  | "spec"
  | "resolution"
  | "design"
  | "access"
  | "installer";
function Choice({
  label,
  value,
  options,
  change,
  disabled = false,
}: {
  label: string;
  value: string;
  options: Option[];
  change: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="cf-choice">
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => change(e.target.value)}
      >
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
      <Icon name="ChevronDown" size={14} />
    </label>
  );
}
export function CatalogFilters({ ru }: { ru: boolean }) {
  const {
    filters: f,
    query,
    edition,
    expanded,
    liveCreators,
    liveBuilds,
  } = useCatalogStore();
  const creators = liveCreators ?? fallbackCreators;
  const addons = useMemo(
    () =>
      [...new Set((liveBuilds ?? sampleBuilds).flatMap((b) => b.addons))].sort(
        (a, b) => (a === "ElvUI" ? -1 : b === "ElvUI" ? 1 : a.localeCompare(b)),
      ),
    [liveBuilds],
  );
  const [panel, setPanel] = useState<"creators" | "addons" | null>(null);
  const [needle, setNeedle] = useState("");
  const t = (r: string, en: string) => (ru ? r : en);
  const names = (list: string[]): Option[] => list.map((v) => [v, v]);
  const specs = [
    ...new Set(
      games
        .filter((g) => edition === "all" || edition === g.id)
        .flatMap((g) => profileSpecs(g.id, f.classId)),
    ),
  ];
  if (f.spec && !specs.includes(f.spec)) specs.push(f.spec);
  const fields: Record<Field, [string, Option[]]> = {
    role: [
      t("Роль", "Role"),
      [
        ["healer", t("Хилер", "Healer")],
        ["tank", t("Танк", "Tank")],
        ["dps", t("ДПС", "DPS")],
      ],
    ],
    classId: [
      t("Класс", "Class"),
      auraClasses.map((c) => [c.id, ru ? c.ru : c.name]),
    ],
    spec: [t("Специализация", "Specialization"), names(specs)],
    resolution: [
      t("Разрешение", "Resolution"),
      [
        ...names(["1080p", "1440p", "4K"]),
        ["Ultrawide", t("Ультраширокое", "Ultrawide")],
      ],
    ],
    design: [
      t("Стиль", "Style"),
      [
        ["dark", t("Тёмный", "Dark")],
        ["color", t("Цветной", "Color")],
        ["minimal", t("Минималистичный", "Minimal")],
        ["dense", t("Плотный", "Dense")],
      ],
    ],
    access: [
      t("Доступ", "Access"),
      [
        ["free", t("Бесплатные", "Free")],
        ["subscription", t("По подписке", "Subscription")],
        ...names(["Patreon", "Boosty", "Twitch"]),
      ],
    ],
    installer: [
      t("Установщик в игре", "In-game installer"),
      [
        ["yes", t("Есть установщик", "With installer")],
        ["no", t("Без установщика", "Without installer")],
      ],
    ],
  };
  const setField = (id: Field, value: string) =>
    setFilters(
      id === "classId" ? { classId: value, spec: "" } : { [id]: value },
    );
  function field(id: Field) {
    const [label, opts] = fields[id];
    return (
      <Choice
        key={id}
        label={label}
        value={f[id]}
        options={[["", label], ...opts]}
        disabled={id === "spec" && !f.classId}
        change={(v) => setField(id, v)}
      />
    );
  }
  function toggle(name: string) {
    setFilters({
      creators: f.creators.includes(name)
        ? f.creators.filter((n) => n !== name)
        : [...f.creators, name],
    });
  }
  function addon(name: string, mode: AddonMode | "") {
    const next = { ...f.addons };
    if (mode) next[name] = mode;
    else delete next[name];
    setFilters({ addons: next });
  }
  const modes = {
    include: t("Использует", "Uses"),
    exclude: t("Не использует", "Does not use"),
  };
  const chips: { label: string; clear: () => void }[] = [];
  if (query.trim())
    chips.push({
      label: query,
      clear: () => useCatalogStore.setState({ query: "", scrollTop: 0 }),
    });
  const game = games.find((g) => g.id === edition);
  if (game)
    chips.push({
      label: game.title,
      clear: () => useCatalogStore.setState({ edition: "all", scrollTop: 0 }),
    });
  for (const name of f.creators)
    chips.push({ label: name, clear: () => toggle(name) });
  for (const id of Object.keys(fields) as Field[])
    if (f[id])
      chips.push({
        label: fields[id][1].find(([key]) => key === f[id])?.[1] ?? f[id],
        clear: () => setField(id, ""),
      });
  for (const [name, mode] of Object.entries(f.addons))
    chips.push({
      label: modes[mode] + " · " + name,
      clear: () => addon(name, ""),
    });
  const visible = addons.filter((a) =>
    a.toLowerCase().includes(needle.trim().toLowerCase()),
  );
  const creatorLabel = t("Креаторы", "Creators");
  const addonLabel = t("Аддоны", "Addons");
  const advancedCount = (
    [
      "classId",
      "spec",
      "resolution",
      "design",
      "access",
      "installer",
    ] as const
  ).filter((id) => Boolean(f[id])).length;
  function trigger(id: "creators" | "addons", label: string, count: number) {
    return (
      <button
        className="cf-trigger"
        aria-expanded={panel === id}
        onClick={() => {
          setPanel(panel === id ? null : id);
          setNeedle("");
        }}
      >
        {label}
        {count > 0 && <b>{count}</b>}
        <Icon name="ChevronDown" size={14} />
      </button>
    );
  }

  return (
    <section
      className="catalog-filters"
      aria-label={t("Фильтры каталога", "Catalog filters")}
      onKeyDown={(e) => {
        if (e.key === "Escape") setPanel(null);
      }}
    >
      <div
        className="cf-editions"
        role="group"
        aria-label={t("Версия игры", "Game edition")}
      >
        <button
          type="button"
          className="cf-edition-chip"
          aria-pressed={edition === "all"}
          onClick={() =>
            useCatalogStore.setState({ edition: "all", scrollTop: 0 })
          }
        >
          {t("Все версии WoW", "All WoW editions")}
        </button>
        {games.map((g) => (
          <button
            type="button"
            key={g.id}
            className="cf-edition-chip"
            aria-pressed={edition === g.id}
            onClick={() =>
              useCatalogStore.setState({ edition: g.id, scrollTop: 0 })
            }
          >
            {g.title}
          </button>
        ))}
      </div>
      <div className="cf-main">
        {trigger("creators", creatorLabel, f.creators.length)}
        {field("role")}
        {trigger("addons", addonLabel, Object.keys(f.addons).length)}
        <button
          type="button"
          className="cf-trigger cf-more"
          aria-expanded={expanded}
          onClick={() => {
            setPanel(null);
            useCatalogStore.setState({ expanded: !expanded });
          }}
        >
          <Icon name="ChevronDown" size={14} />
          {expanded
            ? t("Скрыть", "Show less")
            : t("Ещё фильтры", "More filters")}
          {advancedCount > 0 && <b>{advancedCount}</b>}
        </button>
      </div>
      {panel === "creators" && (
        <div className="cf-panel cf-creators">
          {creators.map((c) => (
            <button
              key={c.id}
              aria-pressed={f.creators.includes(c.name)}
              onClick={() => toggle(c.name)}
            >
              <CreatorAvatar author={c} ru={ru} className="rail-avatar" />
              {c.name}
              {f.creators.includes(c.name) && <Icon name="Check" />}
            </button>
          ))}
        </div>
      )}
      {panel === "addons" && (
        <div className="cf-panel">
          <input
            type="search"
            aria-label={t("Поиск аддона", "Search addons")}
            placeholder={t("Поиск аддона", "Search addons")}
            value={needle}
            onChange={(e) => setNeedle(e.target.value)}
          />
          <p>
            {t(
              "«Не использует» учитывает только подтверждённое отсутствие аддона.",
              "“Does not use” requires confirmed absence of the addon.",
            )}
          </p>
          <div className="cf-addons" key={needle}>
            {visible.map((name) => (
              <div key={name}>
                <span>{name}</span>
                <Choice
                  label={name}
                  value={f.addons[name] ?? ""}
                  options={[
                    ["", t("Не важно", "Any")],
                    ["include", modes.include],
                    ["exclude", modes.exclude],
                  ]}
                  change={(v) => addon(name, v as AddonMode | "")}
                />
              </div>
            ))}
            {!visible.length && (
              <p>{t("Аддон не найден", "No matching addon")}</p>
            )}
          </div>
        </div>
      )}
      {expanded && (
        <div className="cf-panel cf-advanced">
          {field("classId")}
          {field("spec")}
          {field("resolution")}
          {field("design")}
          {field("access")}
          {field("installer")}
        </div>
      )}
      {(chips.length > 0 || f.sort !== "new") && (
        <div className="catalog-selection">
          {chips.map(({ label, clear }, i) => (
            <button
              key={i + label}
              aria-label={t("Убрать ", "Remove ") + label}
              onClick={clear}
            >
              <span>{label}</span>
              <Icon name="X" size={14} />
            </button>
          ))}

          <button
            className="cf-clear"
            onClick={() => {
              resetCatalog();
              setNeedle("");
              setPanel(null);
            }}
          >
            {t("Сбросить всё", "Reset all")}
          </button>
        </div>
      )}
    </section>
  );
}

export function CatalogSort({ ru }: { ru: boolean }) {
  const sort = useCatalogStore((s) => s.filters.sort);
  return (
    <Choice
      label={ru ? "Сортировка" : "Sort"}
      value={sort}
      options={[
        ["new", ru ? "Новые" : "Newest"],
        ["updated", ru ? "Недавно обновлённые" : "Recently updated"],
        ["name", ru ? "По названию" : "By name"],
      ]}
      change={(v) => setFilters({ sort: v as Filters["sort"] })}
    />
  );
}
