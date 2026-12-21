import type { CatalogBuild } from "./storefront";

type CreatorMembership = {
  creator: CatalogBuild["creator"];
  server: string;
  roles: string[];
  requiredTier: string;
  restrictedBuild: string;
};

// Temporary display data. Replace with the creator memberships API when available.
// A Discord role is scoped to its own server. Never use these examples for access checks.
export const sampleMemberships: CreatorMembership[] = [
  {
    creator: "Rasl",
    server: "Rasl UI",
    roles: ["IMP"],
    requiredTier: "IMP",
    restrictedBuild: "Rasl UI · ElvUI",
  },
  {
    creator: "Kiratank",
    server: "KiraUI",
    roles: [],
    requiredTier: "Supporter",
    restrictedBuild: "KiraUI",
  },
];
