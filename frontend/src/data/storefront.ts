import {
  defaults,
  matches,
  orderResults,
  type Filters,
} from "./catalogFilters";
import { games, uiPacks } from "./mockData";
import logo from "../assets/catalog/creators/firwho-symbol.png";
import color from "../assets/catalog/user/ui-dps-color.png";
import dark from "../assets/catalog/user/ui-dps-dark.png";

// Local design preview only. Never pass these records to entitlement or installer APIs.
type Localized = { ru: string; en: string };
const copy = (ru: string, en: string): Localized => ({ ru, en });
type Art = { src: string | null; sourceUrl: string | null; caption: Localized };
type Build = {
  id: string;
  name: string;
  kind?: "ui" | "aura";
  editions: string[];
  status: "locked" | "available" | "installed" | "update";
  cover: Art;
  description: Localized;
  addons: string[];
  roles: string[];
  allSpecs?: boolean;
  without?: string[];
  designs?: readonly string[];
  updatedAt?: string;
  addedAt?: string;
  profiles: Localized | null;
  resolutions: readonly string[];
  installer: boolean | null;
  version?: string;
  releases?: { id: string; gameId: string; version: string }[];
  style?: "Dark" | "Color";
};
type CreatorRecord = {
  description?: Localized;
  about?: Localized;
  networks?: Partial<Record<"youtube" | "instagram" | "tiktok" | "x", string>>;
  id: string;
  name: string;
  initials: string;
  tint: string;
  avatar: Art;
  sourceUrl: string | null;
  links: Record<"patreon" | "boosty" | "discord" | "twitch", string | null>;
  methods: string[];
  access: Localized;
  price: Localized | null;
  builds: Build[];
};

const sampleLabel = copy("Тестовые данные", "Test data");
// Dev-server paths only. Importing these files (even via an eager DEV glob)
// would emit the private preview images into dist during a Vite build.
declare const __LOCAL_CREATOR_IMAGES__: string[];
function preview(file: string, sourceUrl: string): Art {
  return {
    src:
      import.meta.env.DEV && __LOCAL_CREATOR_IMAGES__.includes(file)
        ? "/src/assets/catalog/creators/" + file
        : null,
    sourceUrl,
    caption: sampleLabel,
  };
}
const projectArt = (src: string): Art => ({
  src,
  sourceUrl: null,
  caption: copy("Материалы FirwhoUI", "FirwhoUI assets"),
});
const allProfiles = copy(
  "Все классы и специализации",
  "All classes and specializations",
);
const allRoles = ["tank", "healer", "dps"];
const hd = ["1080p", "1440p"];
const rasl = "https://raslpro.ru/interface";
const atrocity = "https://atrocity.gg/";
const kushGallery = "https://uipacks.wago.io/pack/kush-ui/gallery";
const kiraGallery = "https://uipacks.wago.io/pack/kira-ui/gallery";
const kush = "https://kush-ui.com/";
const kira = "https://kiratank.com/interface";
const xerwo = "https://www.patreon.com/cw/xerwo";
const raslCommon = [
  "RaslUI",
  "Plater",
  "Ayije CDM",
  "Details",
  "BigWigs",
  "Naowh Qol",
  "BugSack",
  "BugGrabber",
  "Talent Loadout Ex",
  "Targeted Spells",
  "MinimapButtonBag - Reborn",
  "World Quest Tracker",
  "Class Reminders",
  "BlizzMove",
  "MinimapStats",
  "MPlusTimer",
  "HandyNotes",
  "FriendsGroup",
  "Easy Experience Bar",
  "Black Bar Adjuster",
  "Better Addon List",
  "GCD Optimizer",
  "Simulationcraft",
  "Mythic Dungeon Tools",
  "Auctionator",
  "Account Played",
];
const raslSettings = {
  allSpecs: true,
  editions: ["midnight"],
  status: "locked" as const,
  roles: allRoles,
  resolutions: hd,
  installer: true,
};
const auiSettings = {
  designs: ["minimal"],
  status: "locked",
  roles: allRoles,
  profiles: allProfiles,
  allSpecs: true,
  resolutions: [...hd, "Ultrawide"],
  installer: true,
} as const;

const records: CreatorRecord[] = [
  {
    id: "kush",
    description: copy(
      "Интерфейс WoW Retail для Mythic+ и рейдов",
      "WoW Retail UI for Mythic+ and raids",
    ),
    about: copy(
      "Kush поддерживает профили для всех классов и использует эту же настройку на стримах и соревнованиях.",
      "Kush maintains profiles for every class and uses the same setup on stream and in competitions.",
    ),
    networks: {
      youtube: "https://www.youtube.com/@Kushlul",
      tiktok: "https://www.tiktok.com/@kushlul",
      instagram: "https://www.instagram.com/kushlulttv/",
      x: "https://x.com/kushlulx",
    },
    methods: ["subscription", "Patreon", "Twitch"],
    name: "Kush UI",
    initials: "KU",
    tint: "#4c396b",
    sourceUrl: kush,
    avatar: preview("kush-avatar.webp", kushGallery),
    links: {
      patreon: "https://www.patreon.com/kushini",
      boosty: null,
      discord: "https://discord.gg/pdVfKHU",
      twitch: "https://www.twitch.tv/kushlul",
    },
    access: copy(
      "Patreon или Twitch Tier 1. Установщик в Discord, пакет на Wago.",
      "Patreon or Twitch Tier 1. Installer on Discord, pack on Wago.",
    ),
    price: copy("Patreon · 5 $/мес.", "Patreon · $5/month"),
    builds: [
      {
        id: "kush-retail",
        updatedAt: "2026-10-27",
        name: "Kush UI",
        editions: ["midnight"],
        status: "locked",
        cover: preview("kush-midnight.webp", kushGallery),
        description: copy(
          "Рейдовая раскладка для Midnight и ключей Mythic+. Профили охватывают все специализации, включая отдельное расположение рамок для лекарей.",
          "A Midnight layout for raids and Mythic+ with profiles for every spec and separate healer frame positions.",
        ),
        addons: [
          "KushUI",
          "AdvancedInterfaceOptions",
          "AlterEgo",
          "BugGrabber",
          "BugSack",
          "BigWigs",
          "LittleWigs",
          "EXBoss",
          "EllesmereUI",
          "KiraUI Plugin",
          "MythicDungeonTools",
          "Naowh Smart Reminders",
          "NiceDamage",
          "Simulationcraft",
          "TalentLoadoutsEx",
          "Targeted Spells",
        ],
        roles: allRoles,
        profiles: allProfiles,
        allSpecs: true,
        resolutions: hd,
        installer: true,
      },
    ],
  },
  {
    id: "rasl",
    description: copy(
      "PvE-интерфейс для Midnight",
      "PvE interface for Midnight",
    ),
    about: copy(
      "Rasl выпускает две версии интерфейса — с ElvUI и без него. Для всех специализаций есть настройки отслеживания способностей.",
      "Rasl offers versions with and without ElvUI, with cooldown tracking for every specialization.",
    ),
    methods: ["subscription", "Boosty"],
    name: "Rasl",
    initials: "R",
    tint: "#3b4e6d",
    sourceUrl: rasl,
    avatar: preview("rasl-avatar.png", rasl),
    links: {
      patreon: null,
      boosty: "https://boosty.to/rasl",
      discord: "https://discord.gg/4Jb43F2",
      twitch: "https://twitch.tv/rasl",
    },
    access: copy(
      "Любой уровень Boosty, начиная с IMP.",
      "Any Boosty membership, starting with IMP.",
    ),
    price: copy("Boosty IMP · 3,90 $/мес.", "Boosty IMP · $3.90/month"),
    builds: [
      {
        ...raslSettings,
        id: "rasl-elvui",
        name: "Rasl UI · ElvUI",
        cover: preview("rasl-elvui.jpg", rasl),
        description: copy(
          "PvE-интерфейс с ElvUI, настроенными неймплейтами Plater и отслеживанием способностей в Ayije CDM.",
          "PvE setup with ElvUI, custom Plater nameplates and ability tracking in Ayije CDM.",
        ),
        profiles: copy(
          "CDM для всех специализаций. Отдельный профиль ElvUI для лекарей.",
          "CDM for all specs. Separate ElvUI healer profile.",
        ),
        addons: ["ElvUI", ...raslCommon],
      },
      {
        ...raslSettings,
        id: "rasl-standalone",
        without: ["ElvUI"],
        name: "Rasl UI · No ElvUI",
        cover: preview("rasl-no-elvui.jpg", rasl),
        description: copy(
          "Вариант без ElvUI. Рамки группы и персонажа, панели способностей и таймеры настраиваются отдельными аддонами.",
          "An alternative without ElvUI. Separate addons handle group and player frames, action bars and timers.",
        ),
        profiles: copy(
          "CDM для всех специализаций",
          "CDM for all specializations",
        ),
        addons: [
          "Danders Frames",
          "Unhalted Unit Frames",
          "ActionBars Enhanced",
          ...raslCommon,
        ],
      },
    ],
  },
  {
    id: "atrocity",
    description: copy(
      "Минималистичный рейдовый интерфейс",
      "Minimalist raid interface",
    ),
    about: copy(
      "Atrocity опирается на свой опыт участия в гонке за первое прохождение рейдов. В линейке интерфейсов есть Midnight и Forever.",
      "Atrocity draws on experience in the Race to World First. The collection includes Midnight and Forever.",
    ),
    networks: { youtube: "https://www.youtube.com/@atrocity" },
    methods: ["subscription", "Patreon", "Twitch"],
    name: "atrocityUI",
    initials: "aU",
    tint: "#424656",
    sourceUrl: atrocity,
    avatar: preview("atrocity-avatar.png", atrocity),
    links: {
      patreon: "https://www.patreon.com/atrocityzero",
      boosty: null,
      discord: "https://discord.gg/atrocity",
      twitch: "https://www.twitch.tv/atrocity",
    },
    access: copy(
      "Twitch, Patreon, Discord или разовый доступ на 30 дней.",
      "Twitch, Patreon, Discord or a one-time 30-day pass.",
    ),
    price: copy("Patreon · от 5 $/мес.", "Patreon · from $5/month"),
    builds: [
      {
        ...auiSettings,
        id: "atrocity-midnight",
        designs: ["minimal", "dark", "color"],
        name: "atrocityUI · Midnight",
        editions: ["midnight"],
        cover: preview("atrocity-midnight.webp", atrocity),
        description: copy(
          "Минималистичный интерфейс для рейдов и Mythic+ с профилями под разные роли и форматы экрана.",
          "Minimal raid and Mythic+ layouts with profiles for different roles and display formats.",
        ),
        addons: ["atrocityUI", "atrocityEssentials", "EllesmereUI", "BigWigs"],
      },
      {
        ...auiSettings,
        id: "atrocity-forever",
        name: "atrocityUI · Forever",
        editions: ["forever-classic"],
        cover: preview("atrocity-forever.webp", atrocity),
        description: copy(
          "Вариант интерфейса atrocityUI для WoW Forever. На превью показано расположение элементов в бою с боссом.",
          "The WoW Forever edition of atrocityUI. The creator’s preview shows the layout during a boss encounter.",
        ),
        addons: ["atrocityUI"],
      },
    ],
  },
  {
    id: "kiratank",
    description: copy(
      "KiraUI и гайды для танков в Mythic+",
      "KiraUI and Mythic+ tank guides",
    ),
    about: copy(
      "Kiratank предлагает интерфейс для всех классов. Настроить его можно через аддон KiraUI или импорт профилей с Wago.",
      "Kiratank offers a setup for all classes through the KiraUI addon or profile imports from Wago.",
    ),
    methods: ["subscription", "Patreon", "Twitch"],
    name: "Kiratank",
    initials: "KT",
    tint: "#24565c",
    sourceUrl: kira,
    avatar: preview("kiratank-avatar.webp", kiraGallery),
    links: {
      patreon: "https://www.patreon.com/cw/Kiratank/membership",
      boosty: null,
      discord: "https://discord.com/invite/GaFQM2N5Km",
      twitch: "https://www.twitch.tv/kiratank_tv",
    },
    access: copy(
      "Уровень Supporter через Twitch Sub, Prime или Patreon Normal.",
      "Supporter via Twitch Sub, Prime or Patreon Normal.",
    ),
    price: copy("Patreon Normal · 4,49 $/мес.", "Patreon Normal · $4.49/month"),
    builds: [
      {
        id: "kiraui",
        updatedAt: "2026-08-22",
        name: "KiraUI",
        editions: ["midnight"],
        status: "locked",
        cover: preview("kiratank-ui.webp", kiraGallery),
        description: copy(
          "Интерфейс для Mythic+ с пошаговой настройкой профилей через KiraUI. Есть установка через Wago.",
          "Mythic+ interface with a guided KiraUI profile setup and a Wago installation option.",
        ),
        addons: [
          "KiraUI",
          "BigWigs",
          "LittleWigs",
          "EllesmereUI",
          "KiraUI-Plugin",
          "Kiratank_SharedMedia",
          "MythicDungeonTools",
          "RaiderIO",
        ],
        roles: allRoles,
        profiles: allProfiles,
        allSpecs: true,
        resolutions: [...hd, "4K"],
        installer: true,
      },
    ],
  },
  {
    id: "xerwo",
    description: copy("Интерфейс xerwoUI", "Creator of xerwoUI"),
    about: copy(
      "Xerwo строит интерфейс XUI 13.0 на трёх основных аддонах и предоставляет доступ через Patreon.",
      "Xerwo builds XUI 13.0 around three core addons and provides access through Patreon.",
    ),
    methods: ["subscription", "Patreon"],
    name: "Xerwo",
    initials: "X",
    tint: "#623654",
    sourceUrl: xerwo,
    avatar: preview("xerwo-avatar.png", xerwo),
    links: {
      patreon: xerwo,
      boosty: null,
      discord: null,
      twitch: "https://www.twitch.tv/xerwo",
    },
    access: copy("Подписка на Patreon.", "Patreon membership."),
    price: copy("Patreon · от 5 $/мес.", "Patreon · from $5/month"),
    builds: [
      {
        id: "xerwoui",
        name: "xerwoUI",
        editions: [],
        status: "locked",
        cover: preview("xerwo-ui.jpg", xerwo),
        description: copy(
          "Интерфейс Xerwo для World of Warcraft. В открытом анонсе XUI 13.0 автор описывает переработку на базе трёх основных аддонов.",
          "Xerwo’s World of Warcraft interface. The public XUI 13.0 announcement describes a redesign around three core addons.",
        ),
        addons: [],
        roles: [],
        profiles: null,
        resolutions: [],
        installer: null,
      },
    ],
  },
  {
    id: "ui-labs",
    description: copy(
      "DPS-интерфейсы Color и Dark",
      "Color and Dark DPS layouts",
    ),
    methods: ["subscription", "Boosty", "Twitch"],
    name: "FirwhoUI",
    initials: "F",
    tint: "#552080",
    sourceUrl: null,
    avatar: projectArt(logo),
    links: {
      patreon: null,
      boosty: "https://boosty.to/firwhoui",
      discord: "https://discord.gg/firwho",
      twitch: "https://www.twitch.tv/firwho",
    },
    networks: {
      youtube: "https://www.youtube.com/@firwho",
    },
    access: copy(
      "Доступ определяется ролью в Discord.",
      "Access depends on the Discord role.",
    ),
    price: null,
    builds: uiPacks.map((pack): Build => {
      const isColor = pack.id === "ui-dps-color";
      return {
        id: pack.id,
        name: isColor ? "DPS Color" : "DPS Dark",
        style: isColor ? "Color" : "Dark",
        designs: isColor ? ["color"] : ["dark", "minimal"],
        version: pack.version.split(" ").pop(),
        editions: games.map((g) => g.id),
        cover: projectArt(isColor ? color : dark),
        status: isColor ? "update" : "available",
        description: copy(
          isColor
            ? "Цветной DPS-интерфейс с рейдовыми рамками и панелями восстановления способностей."
            : "Тёмная раскладка DPS для быстрого чтения боевой информации.",
          pack.description,
        ),
        roles: ["dps"],
        profiles: null,
        addons: [],
        resolutions: [],
        installer: null,
      };
    }),
  },
];

export type Creator = Omit<CreatorRecord, "networks"> & {
  socials: Partial<
    Record<
      | keyof CreatorRecord["links"]
      | keyof NonNullable<CreatorRecord["networks"]>
      | "website",
      string | null
    >
  >;
  addons: string[];
};
export const creators: Creator[] = records.map(({ networks, ...record }) => ({
  ...record,
  socials: {
    ...record.links,
    ...networks,
    website:
      record.sourceUrl === record.links.patreon ? null : record.sourceUrl,
  },
  addons: [...new Set(record.builds.flatMap((b) => b.addons))],
}));

export const sampleBuilds = creators.flatMap((author) =>
  author.builds.map((build) => {
    const supported = games.filter((game) => build.editions.includes(game.id));
    return {
      ...build,
      kind: build.kind ?? "ui",
      addedAt: build.addedAt ?? "2026-12-21",
      methods: author.methods,
      designs: build.designs ?? [],
      without: build.without ?? [],
      author,
      creator: author.name,
      supported,
      game: supported[0],
      sample: true,
    };
  }),
);
export type CatalogBuild = (typeof sampleBuilds)[number];
export function filterBuilds(
  builds: CatalogBuild[],
  search: string,
  edition: string,
  filters: Filters = defaults,
) {
  const terms = search.trim().toLowerCase().split(/\s+/);
  const results = builds.filter((build) => {
    const { name, creator, supported } = build;
    if (!matches(build, filters, edition)) return false;
    if (edition !== "all" && !supported.some((game) => game.id === edition))
      return false;
    const text = [name, creator, ...supported.map((game) => game.title)]
      .join(" ")
      .toLowerCase();
    return terms.every((term) => text.includes(term));
  });
  return orderResults(results, filters.sort);
}

export function buildStates(ru: boolean) {
  return {
    available: {
      label: ru ? "Доступно" : "Available",
      action: ru ? "Установить" : "Install",
      icon: "Download",
    },
    locked: {
      label: ru ? "По подписке" : "Subscription",
      action: ru ? "Подробнее" : "Details",
      icon: "ArrowUpRight",
    },
    installed: {
      label: ru ? "Установлено" : "Installed",
      action: ru ? "Посмотреть" : "Preview",
      icon: "ChevronRight",
    },
    update: {
      label: ru ? "Есть обновление" : "Update available",
      action: ru ? "Обновить" : "Update",
      icon: "RefreshCw",
    },
  } as const;
}
