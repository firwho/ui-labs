import { describe, it, expect } from "vitest";
import { defaults, type Filters } from "./catalogFilters";
import { sampleBuilds, filterBuilds } from "./storefront";
import {
  useCatalogStore,
  resetCatalog,
  setFilters,
  selectCreator,
} from "../store/catalogStore";
const find = (partial: Partial<Filters>, q = "", game = "all") =>
  filterBuilds(sampleBuilds, q, game, { ...defaults, ...partial }).map(
    (b) => b.id,
  );
describe("catalog filters", () => {
  it("requires explicit absence and combines positive and negative addons", () => {
    expect(find({ addons: { ElvUI: "exclude" } })).toEqual(["rasl-standalone"]);
    expect(find({ addons: { ElvUI: "include" } })).toEqual(["rasl-elvui"]);
    expect(find({ addons: { ElvUI: "exclude", Plater: "include" } })).toEqual([
      "rasl-standalone",
    ]);
    expect(
      find({ addons: { ElvUI: "exclude", EllesmereUI: "include" } }),
    ).toEqual([]);
  });
  it("keeps unknown data distinct from no and free", () => {
    expect(find({}, "xerwo")).toEqual(["xerwoui"]);
    for (const patch of [
      { installer: "no" },
      { resolution: "1080p" },
      { role: "tank" },
      { design: "minimal" },
      { classId: "Mage" },
    ]) {
      expect(find(patch, "xerwo")).toEqual([]);
    }
    expect(find({ access: "free" }, "FirwhoUI")).toEqual([]);
    const example = { ...sampleBuilds[0], installer: false, methods: ["free"] };
    expect(
      filterBuilds([example], "", "all", {
        ...defaults,
        installer: "no",
        access: "free",
      }),
    ).toEqual([example]);
  });
  it("unions chosen creators within an intersection of criteria", () => {
    const filters: Partial<Filters> = {
      creators: ["Rasl", "Kiratank"],
      role: "healer",
      resolution: "1440p",
      classId: "Priest",
      spec: "Discipline",
      installer: "yes",
      addons: { BigWigs: "include" },
    };
    expect(find(filters, "", "midnight")).toEqual([
      "rasl-elvui",
      "rasl-standalone",
      "kiraui",
    ]);
    expect(
      find({ ...filters, access: "Boosty" }, "No Elv", "midnight"),
    ).toEqual(["rasl-standalone"]);
    expect(find({ ...filters, access: "Twitch" })).toEqual(["kiraui"]);
    expect(find(filters, "", "forever-classic")).toEqual([]);
  });
  it("uses edition-specific classes, styles and actual payment methods", () => {
    expect(
      find({ classId: "Evoker", spec: "Augmentation" }, "", "forever-classic"),
    ).toEqual([]);
    expect(
      find({
        design: "color",
        role: "dps",
        access: "Patreon",
        resolution: "Ultrawide",
      }),
    ).toEqual(["atrocity-midnight"]);
    expect(find({ access: "Twitch" }, "Xerwo")).toEqual([]);
    expect(find({ resolution: "4K" })).toEqual(["kiraui"]);
  });
  it("sorts dates descending, unknown last, without rearranging the source", () => {
    const original = sampleBuilds.map((b) => b.id);
    expect(find({ sort: "updated" }).slice(0, 2)).toEqual([
      "kush-retail",
      "kiraui",
    ]);
    expect(find({ sort: "name" })[0]).toBe("atrocity-forever");
    const recent = { ...sampleBuilds[1], addedAt: "2026-12-22" };
    expect(filterBuilds([sampleBuilds[0], recent], "", "all")[0]).toBe(recent);
    expect(sampleBuilds.map((b) => b.id)).toEqual(original);
  });
  it("keeps filters when opening a build and clears search, edition, sort and criteria on reset", () => {
    selectCreator("Rasl");
    setFilters({ addons: { ElvUI: "exclude" }, sort: "name" });
    useCatalogStore.setState({ query: "Rasl", edition: "midnight" });
    const before = useCatalogStore.getState();
    useCatalogStore.setState({
      source: "home",
      selected: sampleBuilds[2],
      scrollTop: 300,
    });
    expect(useCatalogStore.getState().filters).toEqual(before.filters);
    expect(before.filters.creators).toEqual(["Rasl"]);
    resetCatalog();
    expect(useCatalogStore.getState()).toMatchObject({
      query: "",
      edition: "all",
      filters: defaults,
      scrollTop: 0,
    });
  });
});
