export type AuraPreview = { id: string; label: string; src: string };
const media = import.meta.glob<string>(
  "../assets/previews/wotlk/*.{png,gif,webp}",
  {
    eager: true,
    query: "?url",
    import: "default",
  },
);
const files: Record<string, [string, Record<string, string>]> = {
  Warrior: ["warrior overol", { Arms: "arms warr", Fury: "fury warr" }],
  Paladin: ["paladin overol", { Retribution: "retri pala" }],
  Hunter: ["hinter overol", { Marksmanship: "mm hunt", Survival: "surv hunt" }],
  Rogue: [
    "rogue overol",
    { Assassination: "assa rogue", "Combat / Outlaw": "combat rogue" },
  ],
  Priest: ["priest overol", { Shadow: "shadow priest" }],
  Shaman: [
    "shaman overol",
    { Elemental: "elem sham", Enhancement: "enhance sham" },
  ],
  Mage: ["mage overol", { Arcane: "arcane mage", Fire: "fire mage" }],
  Warlock: [
    "warlock overol",
    { Affliction: "affli wl", Demonology: "demo wl", Destruction: "destr wl" },
  ],
  Druid: ["druid overol", { Balance: "bala dru", Feral: "feral dru" }],
  DeathKnight: ["dk overol", { Frost: "frost dk", Unholy: "unholy dk" }],
};
export function auraPreviews(
  gameId: string,
  classId: string,
  ru: boolean,
): AuraPreview[] {
  if (gameId !== "wrath-classic" || !files[classId]) return [];
  const [overview, specs] = files[classId];
  return [
    ["overview", ru ? "Общий вид" : "Overview", overview],
    ...Object.entries(specs).map(([name, file]) => [
      name,
      name === "Combat / Outlaw" ? "Combat" : name,
      file,
    ]),
  ]
    .map(([id, label, file]) => ({
      id,
      label,
      src:
        Object.entries(media).find(
          ([path]) =>
            path
              .split("/")
              .pop()
              ?.replace(/\.[^.]+$/, "") === file,
        )?.[1] ?? "",
    }))
    .filter((item) => item.src !== "");
}
