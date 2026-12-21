// Local navigation only. Never grants a session, entitlement or package access.
export const devPageAccess =
  import.meta.env.DEV && import.meta.env.VITE_DEV_PAGE_ACCESS === "true";
