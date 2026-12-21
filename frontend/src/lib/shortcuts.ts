import type { PageKey } from "../types";
import { devPageAccess } from "./devAccess";

const mac = /Mac|iPhone|iPad/.test(navigator.platform);
export const modifierLabel = mac ? "⌘" : "Ctrl";
export const shortcutLabel = (key: string) => `${modifierLabel}+${key}`;
export const pageShortcuts: Partial<Record<PageKey, string>> = {
  home: "1",
  myBuilds: "2",
  downloads: "3",
  news: "4",
  account: "5",
  settings: ",",
};
export const canOpenPage = (page: PageKey, subscribed: boolean) =>
  devPageAccess ||
  subscribed ||
  [
    "home",
    "myBuilds",
    "build",
    "creator",
    "downloads",
    "account",
    "settings",
    "news",
  ].includes(page);
