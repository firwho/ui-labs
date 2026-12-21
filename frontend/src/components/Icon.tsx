import { forwardRef } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BellIcon,
  CalendarBlankIcon,
  CheckIcon,
  CheckCircleIcon,
  CaretDownIcon,
  CaretRightIcon,
  CircleIcon,
  QuestionIcon,
  CopyIcon,
  DiscordLogoIcon,
  DownloadSimpleIcon,
  FolderOpenIcon,
  GameControllerIcon,
  GlobeIcon,
  StackIcon,
  SquaresFourIcon,
  SpinnerGapIcon,
  CornersOutIcon,
  MinusIcon,
  MoonIcon,
  NewspaperIcon,
  PaletteIcon,
  SidebarSimpleIcon,
  ArrowsClockwiseIcon,
  ArrowCounterClockwiseIcon,
  MagnifyingGlassIcon,
  ShieldCheckIcon,
  SnowflakeIcon,
  SparkleIcon,
  SunIcon,
  UserIcon,
  MagicWandIcon,
  YoutubeLogoIcon,
  TwitchLogoIcon,
  PatreonLogoIcon,
  InstagramLogoIcon,
  TiktokLogoIcon,
  XLogoIcon,
  StarIcon,
  LightningIcon,
  XIcon,
  WarningCircleIcon,
  InfoIcon,
  type IconProps as PhosphorProps,
} from "@phosphor-icons/react";

export const iconNames = {
  ArrowLeft: ArrowLeftIcon,
  ArrowRight: ArrowRightIcon,
  ArrowUpRight: ArrowUpRightIcon,
  Bell: BellIcon,
  CalendarDays: CalendarBlankIcon,
  Check: CheckIcon,
  CheckCircle2: CheckCircleIcon,
  ChevronDown: CaretDownIcon,
  ChevronRight: CaretRightIcon,
  Circle: CircleIcon,
  CircleHelp: QuestionIcon,
  Copy: CopyIcon,
  Discord: DiscordLogoIcon,
  Download: DownloadSimpleIcon,
  FolderOpen: FolderOpenIcon,
  Gamepad2: GameControllerIcon,
  Globe2: GlobeIcon,
  Layers3: StackIcon,
  LayoutGrid: SquaresFourIcon,
  LoaderCircle: SpinnerGapIcon,
  Maximize2: CornersOutIcon,
  Minus: MinusIcon,
  Moon: MoonIcon,
  Newspaper: NewspaperIcon,
  Palette: PaletteIcon,
  PanelLeft: SidebarSimpleIcon,
  RefreshCw: ArrowsClockwiseIcon,
  RotateCcw: ArrowCounterClockwiseIcon,
  Search: MagnifyingGlassIcon,
  ShieldCheck: ShieldCheckIcon,
  Snowflake: SnowflakeIcon,
  Sparkles: SparkleIcon,
  Sun: SunIcon,
  UserRound: UserIcon,
  WandSparkles: MagicWandIcon,
  YouTube: YoutubeLogoIcon,
  Twitch: TwitchLogoIcon,
  Patreon: PatreonLogoIcon,
  Instagram: InstagramLogoIcon,
  TikTok: TiktokLogoIcon,
  TwitterX: XLogoIcon,
  Star: StarIcon,
  Boosty: LightningIcon,
  X: XIcon,
  Warning: WarningCircleIcon,
  Info: InfoIcon,
} as const;
export type IconName = keyof typeof iconNames;
type IconProps = Omit<
  PhosphorProps,
  "weight" | "color" | "stroke" | "strokeWidth" | "fill" | "size"
> & {
  name: IconName;
  size?: number;
};

/** All app icons inherit text color and share the regular Phosphor weight. */
export const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon(
  { name, size = 16, className = "", ...props },
  ref,
) {
  const Glyph = iconNames[name];
  return (
    <Glyph
      {...props}
      ref={ref}
      className={`app-icon ${className}`}
      size={size}
      color="currentColor"
      weight="regular"
      aria-hidden={props["aria-label"] ? undefined : true}
      focusable="false"
    />
  );
});
