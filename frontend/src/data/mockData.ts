import type { GameItem, SettingsItem } from "../types";
import tbcIcon from "../assets/firwho/tbc.png";
import wotlkIcon from "../assets/firwho/wotlk.png";
import mopIcon from "../assets/firwho/mop.png";
import midnightIcon from "../assets/firwho/MIDNIGHTHYPE-2x.png";
import classicIcon from "../assets/catalog/forever-logo.webp";
import foreverArt from "../assets/catalog/forever-art.png";
import warriorArt from "../assets/firwho/class-art/classes-warrior-fury.jpg";
import mageArt from "../assets/firwho/class-art/classes-mage-arcane.jpg";
import tbcArt from "../assets/firwho/games/tbc.jpg";
import wotlkArt from "../assets/firwho/games/wotlk.jpg";
import mopArt from "../assets/firwho/games/mop.jpg";
import midnightArt from "../assets/firwho/games/midnight.jpg";
import mdpsRole from "../assets/firwho/roles/mdps.png";

export const navigation = [
  { id: "home", label: "UI Packs", ru: "UI-паки" },
  { id: "weakauras", label: "WeakAuras / CDM", ru: "WeakAuras / CDM" },
  { id: "myBuilds", label: "My builds", ru: "Мои сборки" },
  { id: "downloads", label: "Downloads", ru: "Загрузки" },
  { id: "news", label: "News", ru: "Новости" },
  { id: "account", label: "Account", ru: "Аккаунт" },
  { id: "settings", label: "Settings", ru: "Настройки" },
] as const;

export const games: GameItem[] = [
  {
    id: "tbc-anniversary",
    title: "TBC Anniversary",
    subtitle: "Classic upgrade experience",
    status: "Installed",
    version: "2.7.1",
    latestVersion: "2.7.1",
    description:
      "A premium experience for TBC players with curated UI packs, addons, and quality-of-life tools.",
    artGradient: "from-sky-500/40 via-blue-500/10 to-slate-950",
    featureTags: ["UI Pack", "Plater", "WeakAuras"],
    icon: tbcIcon,
    art: tbcArt,
    modules: [
      {
        id: "ui-pack",
        name: "UI Pack",
        installed: true,
        latestVersion: "2.7.1",
        status: "Installed",
      },
      {
        id: "weakauras",
        name: "WeakAuras",
        installed: true,
        latestVersion: "3.1.4",
        status: "Installed",
      },
      {
        id: "plater",
        name: "Plater",
        installed: true,
        latestVersion: "1.9.0",
        status: "Installed",
      },
      {
        id: "shared-media",
        name: "SharedMedia",
        installed: true,
        latestVersion: "1.5.2",
        status: "Installed",
      },
      {
        id: "bigwigs",
        name: "BigWigs",
        installed: true,
        latestVersion: "4.18.0",
        status: "Installed",
      },
    ],
  },
  {
    id: "wrath-classic",
    title: "WotLK Private",
    subtitle: "BigWigs raid support",
    status: "Not Installed",
    version: "1.0.0",
    latestVersion: "1.1.4",
    description: "UI packs and class auras for WotLK private servers.",
    artGradient: "from-cyan-300/40 via-blue-800/10 to-slate-950",
    featureTags: ["UI Pack", "WeakAuras", "BigWigs"],
    icon: wotlkIcon,
    art: wotlkArt,
    modules: [
      {
        id: "ui-pack",
        name: "UI Pack",
        installed: false,
        latestVersion: "1.1.4",
        status: "Not installed",
      },
      {
        id: "weakauras",
        name: "WeakAuras",
        installed: false,
        latestVersion: "3.1.4",
        status: "Not installed",
      },
      {
        id: "plater",
        name: "Plater",
        installed: false,
        latestVersion: "1.9.0",
        status: "Not installed",
      },
      {
        id: "shared-media",
        name: "SharedMedia",
        installed: false,
        latestVersion: "1.5.2",
        status: "Not installed",
      },
      {
        id: "bigwigs",
        name: "BigWigs",
        installed: false,
        latestVersion: "4.18.0",
        status: "Not installed",
      },
    ],
  },
  {
    id: "mists-of-pandaria",
    title: "Mists of Pandaria",
    subtitle: "Modern raid-ready UI",
    status: "Coming Soon",
    version: "N/A",
    latestVersion: "N/A",
    description:
      "A complete package designed for Mists of Pandaria with polished panels and raid tools.",
    artGradient: "from-emerald-400/30 via-emerald-800/5 to-slate-950",
    featureTags: ["UI Pack", "SharedMedia", "Plater"],
    icon: mopIcon,
    art: mopArt,
    modules: [
      {
        id: "ui-pack",
        name: "UI Pack",
        installed: false,
        latestVersion: "–",
        status: "Not installed",
      },
      {
        id: "weakauras",
        name: "WeakAuras",
        installed: false,
        latestVersion: "–",
        status: "Not installed",
      },
      {
        id: "plater",
        name: "Plater",
        installed: false,
        latestVersion: "–",
        status: "Not installed",
      },
      {
        id: "shared-media",
        name: "SharedMedia",
        installed: false,
        latestVersion: "–",
        status: "Not installed",
      },
      {
        id: "bigwigs",
        name: "BigWigs",
        installed: false,
        latestVersion: "–",
        status: "Not installed",
      },
    ],
  },
  {
    id: "midnight",
    title: "Midnight",
    subtitle: "Premium retail design",
    status: "Not Installed",
    version: "1.3.0",
    latestVersion: "1.4.0",
    description:
      "Retail-framework UI with premium polish, action bars, and in-game quality-of-life enhancements.",
    artGradient: "from-violet-400/40 via-fuchsia-500/10 to-slate-950",
    featureTags: ["UI Pack", "SharedMedia", "WeakAuras"],
    icon: midnightIcon,
    art: midnightArt,
    modules: [
      {
        id: "ui-pack",
        name: "UI Pack",
        installed: false,
        latestVersion: "1.4.0",
        status: "Update available",
      },
      {
        id: "weakauras",
        name: "WeakAuras",
        installed: false,
        latestVersion: "3.1.4",
        status: "Not installed",
      },
      {
        id: "plater",
        name: "Plater",
        installed: false,
        latestVersion: "1.9.0",
        status: "Not installed",
      },
      {
        id: "shared-media",
        name: "SharedMedia",
        installed: false,
        latestVersion: "1.5.2",
        status: "Not installed",
      },
      {
        id: "bigwigs",
        name: "BigWigs",
        installed: false,
        latestVersion: "4.18.0",
        status: "Not installed",
      },
    ],
  },
  {
    id: "forever-classic",
    title: "Forever",
    subtitle: "Classic",
    status: "Not Installed",
    version: "Classic",
    latestVersion: "Classic",
    description: "UI packs and class auras for Forever Classic.",
    artGradient: "from-amber-400/30 via-yellow-800/10 to-slate-950",
    featureTags: ["Classic", "UI Pack", "WeakAuras"],
    icon: classicIcon,
    art: foreverArt,
    modules: [],
  },
];

// One edition list keeps Games, UI installers and WeakAuras consistent.
export const auraGames = games;

export const uiPacks = [
  {
    id: "ui-dps-color",
    name: "UI DPS Color Mode",
    description:
      "Color-forward DPS layout with readable raid frames and cooldown panels.",
    status: "Installed",
    version: "TBC Anniversary 2.7.1",
    art: warriorArt,
    roleIcon: mdpsRole,
  },
  {
    id: "ui-dps-dark",
    name: "UI DPS Dark Mode",
    description:
      "Minimal dark layout focused on visibility and quick reaction.",
    status: "Not Installed",
    version: "WotLK Private 1.4.0",
    art: mageArt,
    roleIcon: mdpsRole,
  },
];

export const supportedGames = games.map((game) => game.title);

export const quickActions = [
  { title: "Explore library", icon: "Browse" },
  { title: "Open news", icon: "Newspaper" },
  { title: "Manage account", icon: "User" },
];

export const accountProfile = {
  username: "UI Labs",
  subscription: "Gold UI",
  status: "Active",
  discordConnected: false,
};

export const settingsItems: SettingsItem[] = [
  {
    label: "Theme",
    description: "Dark mode interface with premium glow accents.",
    value: "Dark",
  },
  { label: "Language", description: "English (US)", value: "English" },
  {
    label: "Game folder",
    description: "Choose your World of Warcraft folder.",
    value: "Browse...",
  },
  {
    label: "Notifications",
    description: "In-app notification previews enabled.",
    value: "On",
  },
  {
    label: "Auto updates",
    description: "Automatically check for new releases.",
    value: "On",
  },
];
