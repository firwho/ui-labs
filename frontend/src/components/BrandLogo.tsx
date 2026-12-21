import { useShellStore } from "../store/shellStore";
import dark from "../assets/brand/ui-labs-lockup-dark-pink-213x115.png";
import dark2x from "../assets/brand/ui-labs-lockup-dark-pink-426x230.png";
import darkLarge from "../assets/brand/ui-labs-lockup-dark-pink-1024x552.png";
import light from "../assets/brand/ui-labs-lockup-light-213x115.png";
import light2x from "../assets/brand/ui-labs-lockup-light-426x230.png";
import lightLarge from "../assets/brand/ui-labs-lockup-light-1024x552.png";
import darkIcon from "../assets/brand/in-app-icon-dark-64.png";
import lightIcon from "../assets/brand/in-app-icon-light-64.png";
import darkIconLarge from "../assets/brand/in-app-icon-dark-256.png";
import lightIconLarge from "../assets/brand/in-app-icon-light-256.png";

export function BrandSymbol({ className }: { className: string }) {
  const isLight = useShellStore((state) => state.resolvedTheme === "light");
  const [icon, large] = isLight
    ? [lightIcon, lightIconLarge]
    : [darkIcon, darkIconLarge];
  return (
    <img
      className={className}
      src={icon}
      srcSet={`${icon} 64w, ${large} 256w`}
      sizes={className === "sidebar-symbol" ? "40px" : "160px"}
      alt=""
    />
  );
}

export default function BrandLogo({
  placement,
}: {
  placement: "sidebar" | "welcome";
}) {
  const isLight = useShellStore((state) => state.resolvedTheme === "light");
  const [small, medium, large] = isLight
    ? [light, light2x, lightLarge]
    : [dark, dark2x, darkLarge];
  const sidebar = placement === "sidebar";
  return (
    <img
      className={sidebar ? "sidebar-wordmark" : "splash-wordmark"}
      src={small}
      srcSet={`${small} 213w, ${medium} 426w, ${large} 1024w`}
      sizes={sidebar ? "150px" : "180px"}
      alt={sidebar ? "" : "UI Labs"}
    />
  );
}
