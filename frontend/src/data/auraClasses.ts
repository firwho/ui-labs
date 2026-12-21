export type Spec = { name: string; icon: string };
export type AuraClass = { id: string; name: string; ru: string; specs: Spec[] };
const icons = import.meta.glob<string>("../assets/catalog/specs/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
const spec = (name: string, file: string): Spec => ({
  name,
  icon: icons[`../assets/catalog/specs/${file}.png`] ?? "",
});
export const auraClasses: AuraClass[] = [
  {
    id: "Warrior",
    name: "Warrior",
    ru: "Воин",
    specs: [spec("Arms", "Arms Warrior"), spec("Fury", "Fury Warrior")],
  },
  {
    id: "Paladin",
    name: "Paladin",
    ru: "Паладин",
    specs: [spec("Retribution", "Retri Paladin")],
  },
  {
    id: "Hunter",
    name: "Hunter",
    ru: "Охотник",
    specs: [
      spec("Beast Mastery", "BM Hunter"),
      spec("Marksmanship", "MM Hunter"),
      spec("Survival", "Survival Hunter"),
    ],
  },
  {
    id: "Rogue",
    name: "Rogue",
    ru: "Разбойник",
    specs: [
      spec("Assassination", "Assa Rogue"),
      spec("Combat / Outlaw", "Combat Rogue"),
      spec("Subtlety", "Sub Rogue"),
    ],
  },
  {
    id: "Priest",
    name: "Priest",
    ru: "Жрец",
    specs: [spec("Shadow", "Shadow Priest")],
  },
  {
    id: "Shaman",
    name: "Shaman",
    ru: "Шаман",
    specs: [
      spec("Elemental", "Elemental Shaman"),
      spec("Enhancement", "Enhance Shaman"),
    ],
  },
  {
    id: "Mage",
    name: "Mage",
    ru: "Маг",
    specs: [
      spec("Arcane", "Arcane Mage"),
      spec("Fire", "Fire Mage"),
      spec("Frost", "Frost Mage"),
    ],
  },
  {
    id: "Warlock",
    name: "Warlock",
    ru: "Чернокнижник",
    specs: [
      spec("Affliction", "Affliction Warlock"),
      spec("Demonology", "Demo Warlock"),
      spec("Destruction", "Destraction Warlock"),
    ],
  },
  {
    id: "Druid",
    name: "Druid",
    ru: "Друид",
    specs: [spec("Balance", "Balance Druid"), spec("Feral", "Feral Druid")],
  },
  {
    id: "DeathKnight",
    name: "Death Knight",
    ru: "Рыцарь смерти",
    specs: [spec("Frost", "Frost DK"), spec("Unholy", "Unholy DK")],
  },
  {
    id: "Monk",
    name: "Monk",
    ru: "Монах",
    specs: [spec("Windwalker", "WW Monk")],
  },
  {
    id: "DemonHunter",
    name: "Demon Hunter",
    ru: "Охотник на демонов",
    specs: [spec("Havoc", "Havoc DH"), spec("Devourer", "devover dh")],
  },
  {
    id: "Evoker",
    name: "Evoker",
    ru: "Пробудитель",
    specs: [
      spec("Devastation", "Devostation Evoker"),
      spec("Augmentation", "Aug Evoker"),
    ],
  },
];
export function classesForEdition(gameId: string) {
  const count =
    gameId === "midnight"
      ? 13
      : gameId === "mists-of-pandaria"
        ? 11
        : gameId === "wrath-classic"
          ? 10
          : 9;
  return auraClasses.slice(0, count);
}
