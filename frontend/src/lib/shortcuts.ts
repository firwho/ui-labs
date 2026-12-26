import type { PageKey } from "../types";
import { devPageAccess } from "./devAccess";

const mac = /Mac|iPhone|iPad/.test(navigator.platform);
export const modifierLabel = mac ? "⌘" : "Ctrl";
export const shortcutLabel = (key: string) => `${modifierLabel}+${key}`;
export const pageShortcuts: Partial<Record<PageKey, string>> = {
  home: "1",
  weakauras: "2",
  myBuilds: "3",
  downloads: "4",
  news: "5",
  account: "6",
  settings: ",",
};
export const canOpenPage = (page: PageKey, subscribed: boolean) =>
  devPageAccess ||
  subscribed ||
  [
    "home",
    "weakauras",
    "auras",
    "myBuilds",
    "build",
    "creator",
    "downloads",
    "account",
    "settings",
    "news",
  ].includes(page);
