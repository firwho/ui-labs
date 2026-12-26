import { invoke, isTauri } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { V1MembershipsResponse } from "../lib/v1Api";
import type { main } from "./models";

export const nativeAvailable = () => isTauri();
export async function desktopCall<T>(
  method: string,
  args: unknown[] = [],
): Promise<T> {
  if (!isTauri())
    throw new Error("Эта функция доступна в настольном приложении UI Labs");
  return invoke<T>("engine_call", { method, args });
}
export const DiscordProfile = () =>
  desktopCall<main.DiscordProfile>("DiscordProfile");
export const RefreshDiscordProfile = () =>
  desktopCall<main.DiscordProfile>("RefreshDiscordProfile");
export const LogoutDiscord = () => desktopCall<void>("LogoutDiscord");
export const CreatorMemberships = (force = false) =>
  desktopCall<V1MembershipsResponse>("CreatorMemberships", [force]);
export const RedeemAccessCode = (code: string) =>
  desktopCall<{
    ok: boolean;
    alreadyRedeemed?: boolean;
    packId: string;
    channel: string;
    label: string;
  }>("RedeemAccessCode", [code]);
export const AuthorizeV1Download = (
  packId: string,
  versionId = "",
  channel = "stable",
) =>
  desktopCall<Record<string, unknown>>("AuthorizeV1Download", [
    packId,
    versionId,
    channel,
  ]);
export const InstallV1Package = (
  packId: string,
  versionId: string,
  channel: "stable" | "beta",
  gameId: string,
) =>
  desktopCall<string>("InstallV1Package", [packId, versionId, channel, gameId]);
export async function BeginDiscordLogin() {
  const url = await desktopCall<string>("BeginDiscordLogin");
  await openUrl(url);
  return url;
}
export const PackageCatalog = () =>
  desktopCall<main.PackageCatalog>("PackageCatalog");
export const InstallerState = () =>
  desktopCall<main.InstallerState>("InstallerState");
export const InstallPackage = (id: string) =>
  desktopCall<void>("InstallPackage", [id]);
export const CancelPackageInstall = () =>
  desktopCall<void>("CancelPackageInstall");
export const CopyPackageAura = (id: string) =>
  desktopCall<void>("CopyPackageAura", [id]);
export const SetPackageGameFolder = (id: string, path: string) =>
  desktopCall<string>("SetPackageGameFolder", [id, path]);
export async function ChoosePackageGameFolder(id: string) {
  const path = await open({
    directory: true,
    multiple: false,
    title: "Выберите папку версии World of Warcraft",
  });
  return typeof path === "string" ? SetPackageGameFolder(id, path) : "";
}
export const chooseFile = () =>
  open({
    multiple: false,
    directory: false,
    filters: [{ name: "UI / WeakAuras", extensions: ["zip", "txt"] }],
  });
export const chooseSaveFile = () => save({ title: "Сохранить файл" });
