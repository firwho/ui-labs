import type { ReactNode } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { nativeAvailable } from "../platform/desktop";
import { Toast } from "./ui";
export function ExternalLink({
  url,
  ru,
  className,
  children,
}: {
  url: string;
  ru: boolean;
  className: string;
  children: ReactNode;
}) {
  return (
    <a
      className={className}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => {
        if (!nativeAvailable()) return;
        event.preventDefault();
        void openUrl(url).catch(() =>
          Toast.error(ru ? "Не удалось открыть ссылку" : "Could not open link"),
        );
      }}
    >
      {children}
    </a>
  );
}
