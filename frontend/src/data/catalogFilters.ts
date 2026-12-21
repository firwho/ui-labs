import type { CatalogBuild } from "./storefront";
import { classesForEdition } from "./auraClasses";

export type AddonMode = "include" | "exclude";
export type Filters = {
  creators: string[];
  role: string;
  addons: Record<string, AddonMode>;
  classId: string;
  spec: string;
  resolution: string;
  design: string;
  access: string;
  installer: string;
  sort: "new" | "updated" | "name";
};
export const defaults: Filters = {
  creators: [],
  role: "",
  addons: {},
  classId: "",
  spec: "",
  resolution: "",
  design: "",
  access: "",
  installer: "",
  sort: "new",
};

// The existing aura picker only lists DPS. Catalog profiles also include tanks and healers.
const specs: Record<string, string[]> = {
  Warrior: ["Arms", "Fury", "Protection"],
  Paladin: ["Holy", "Protection", "Retribution"],
  Hunter: ["Beast Mastery", "Marksmanship", "Survival"],
  Rogue: ["Assassination", "Outlaw", "Subtlety"],
  Priest: ["Discipline", "Holy", "Shadow"],
  Shaman: ["Elemental", "Enhancement", "Restoration"],
  Mage: ["Arcane", "Fire", "Frost"],
  Warlock: ["Affliction", "Demonology", "Destruction"],
  Druid: ["Balance", "Feral", "Guardian", "Restoration"],
  DeathKnight: ["Blood", "Frost", "Unholy"],
  Monk: ["Brewmaster", "Mistweaver", "Windwalker"],
  DemonHunter: ["Havoc", "Vengeance", "Devourer"],
  Evoker: ["Devastation", "Preservation", "Augmentation"],
};
const classicSpecs: Record<string, string[]> = {
  Druid: ["Balance", "Feral", "Restoration"],
  Rogue: ["Assassination", "Combat", "Subtlety"],
};
export function profileSpecs(edition: string, id: string) {
  if (!classesForEdition(edition).some((c) => c.id === id)) return [];
  return (edition === "forever-classic" && classicSpecs[id]) || specs[id] || [];
}
export function matches(build: CatalogBuild, f: Filters, edition: string) {
  if (f.creators.length && !f.creators.includes(build.creator)) return false;
  if (f.role && !build.roles.includes(f.role)) return false;
  if (f.resolution && !build.resolutions.includes(f.resolution)) return false;
  if (f.design && !build.designs.includes(f.design)) return false;
  if (f.access && !build.methods.includes(f.access)) return false;
  if (f.installer && build.installer !== (f.installer === "yes")) return false;
  if (f.classId || f.spec) {
    if (
      !build.allSpecs ||
      !build.editions.some((id) => {
        if (edition !== "all" && edition !== id) return false;
        const available = profileSpecs(id, f.classId);
        return f.spec ? available.includes(f.spec) : available.length > 0;
      })
    )
      return false;
  }
  return Object.entries(f.addons).every(([name, mode]) =>
    mode === "include"
      ? build.addons.includes(name)
      : build.without.includes(name),
  );
}

export function orderResults(items: CatalogBuild[], sort: Filters["sort"]) {
  return items.sort((a, b) => {
    if (sort === "name")
      return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
    const key = sort === "updated" ? "updatedAt" : "addedAt";
    return (b[key] ?? "").localeCompare(a[key] ?? "");
  });
}
