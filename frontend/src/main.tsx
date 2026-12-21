import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./theme.css";
import "./linear.css";
import "./hallmark.css";
import "./components/brand.css";
import { bootstrapPreferences } from "./store/shellStore";
import {
  AppShortcuts,
  ToastHost,
  TooltipProvider,
  Toast,
} from "./components/ui";

const container = document.getElementById("root");
if (!container) throw new Error("Root container not found");

const root = createRoot(container);
async function start() {
  try {
    await bootstrapPreferences();
  } catch {
    Toast.error("Не удалось прочитать настройки с диска");
  }
  window.addEventListener("firwho:preference-error", () =>
    Toast.error("Не удалось сохранить настройки на диск"),
  );
  root.render(
    <React.StrictMode>
      <TooltipProvider delayDuration={350}>
        <App />
        <AppShortcuts />
        <ToastHost />
      </TooltipProvider>
    </React.StrictMode>,
  );
}
void start();
