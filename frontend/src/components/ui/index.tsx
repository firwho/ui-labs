import {
  forwardRef,
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tip from "@radix-ui/react-tooltip";
import * as Toggle from "@radix-ui/react-switch";
import * as Choice from "@radix-ui/react-select";
import * as Context from "@radix-ui/react-context-menu";
import { Toaster, toast } from "sonner";
import { Icon } from "../Icon";
import { useUIStore } from "../../store/uiStore";
import { useShellStore } from "../../store/shellStore";
import { canOpenPage, pageShortcuts } from "../../lib/shortcuts";
import type { PageKey } from "../../types";
export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "primary" | "secondary" | "ghost" | "danger";
  }
>(({ variant = "secondary", className = "", ...props }, ref) => (
  <button
    ref={ref}
    className={`ui-button ui-button-${variant} ${className}`}
    {...props}
  />
));
export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(({ className = "", ...props }, ref) => (
  <input ref={ref} className={`ui-input ${className}`} {...props} />
));
export function Switch({
  checked,
  onCheckedChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <Toggle.Root
      className="ui-switch"
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={label}
      disabled={disabled}
    >
      <Toggle.Thumb className="ui-switch-thumb" />
    </Toggle.Root>
  );
}
export function Select({
  value,
  onValueChange,
  label,
  options,
}: {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  options: { value: string; label: string }[];
}) {
  return (
    <Choice.Root value={value} onValueChange={onValueChange}>
      <Choice.Trigger className="ui-input ui-select-trigger" aria-label={label}>
        <Choice.Value />
        <Choice.Icon>
          <Icon name="ChevronDown" />
        </Choice.Icon>
      </Choice.Trigger>
      <Choice.Portal>
        <Choice.Content className="ui-menu" position="popper" sideOffset={5}>
          <Choice.Viewport>
            {options.map((option) => (
              <Choice.Item
                key={option.value}
                value={option.value}
                className="ui-menu-item"
              >
                <Choice.ItemText>{option.label}</Choice.ItemText>
                <Choice.ItemIndicator>
                  <Icon name="Check" />
                </Choice.ItemIndicator>
              </Choice.Item>
            ))}
          </Choice.Viewport>
        </Choice.Content>
      </Choice.Portal>
    </Choice.Root>
  );
}
export function Tooltip({ children }: { children: ReactNode; label: string }) {
  return <>{children}</>;
}
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const ru = useUIStore((s) => s.language) === "Русский";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-overlay" />
        <Dialog.Content
          className="ui-modal"
          {...(!description ? { "aria-describedby": undefined } : {})}
        >
          <Dialog.Title className="ui-modal-title">{title}</Dialog.Title>
          {description && (
            <Dialog.Description className="ui-description">
              {description}
            </Dialog.Description>
          )}
          {children}
          <Dialog.Close asChild>
            <Button
              variant="ghost"
              className="ui-modal-close"
              aria-label={ru ? "Закрыть" : "Close"}
            >
              <Icon name="X" />
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function ContextMenu({
  children,
  items,
}: {
  children: ReactNode;
  items: { label: string; onSelect: () => void; disabled?: boolean }[];
}) {
  return (
    <Context.Root>
      <Context.Trigger asChild>{children}</Context.Trigger>
      <Context.Portal>
        <Context.Content className="ui-menu">
          {items.map((item) => (
            <Context.Item
              key={item.label}
              className="ui-menu-item"
              onSelect={item.onSelect}
              disabled={item.disabled}
            >
              {item.label}
            </Context.Item>
          ))}
        </Context.Content>
      </Context.Portal>
    </Context.Root>
  );
}
export const Toast = toast;
export const TooltipProvider = Tip.Provider;
export function ToastHost() {
  const theme = useShellStore((s) => s.resolvedTheme);
  return (
    <Toaster
      theme={theme}
      closeButton
      position="bottom-right"
      icons={{
        success: <Icon name="CheckCircle2" />,
        error: <Icon name="Warning" />,
        warning: <Icon name="Warning" />,
        info: <Icon name="Info" />,
        loading: <Icon name="LoaderCircle" />,
        close: <Icon name="X" />,
      }}
    />
  );
}
export function AppShortcuts() {
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        event.isComposing ||
        event.altKey ||
        !(event.ctrlKey || event.metaKey)
      )
        return;
      const key = event.key.toLowerCase();
      const togglePanel =
        (key === "b" || event.code === "KeyB") && !event.shiftKey;
      if (
        togglePanel &&
        !(
          event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.closest("textarea, select, input:not([type=search])"))
        )
      ) {
        event.preventDefault();
        if (!event.repeat) useShellStore.getState().toggleSidebar();
        return;
      }
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest("input, textarea, select"))
      )
        return;
      if (key === "l" && event.shiftKey) {
        event.preventDefault();
        const shell = useShellStore.getState();
        shell.setTheme(shell.resolvedTheme === "dark" ? "light" : "dark");
        return;
      }
      if (event.shiftKey) return;
      const page = (Object.entries(pageShortcuts) as [PageKey, string][]).find(
        ([, value]) => value === key,
      )?.[0];
      const ui = useUIStore.getState();
      if (
        page &&
        canOpenPage(page, ui.profile.verified && ui.profile.subscribed)
      ) {
        event.preventDefault();
        ui.setActivePage(page);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  return null;
}
