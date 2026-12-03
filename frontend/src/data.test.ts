import { describe, expect, it } from "vitest";
import { fmt, blank, quote } from "./data";
import { translate } from "./lang";
describe("presentation of server calculations", () => {
  it("formats the reference estimate without recalculating it", () => {
    expect(fmt("150.00", "en", "TRY")).toContain("150.00");
    expect(fmt("323.53", "tr", "TRY")).toContain("323,53");
    expect(fmt(null, "en")).toBe("—");
  });
  it("preserves decimal inputs and strips metadata from quote requests", () => {
    const q = quote({ ...blank("MRU"), selling_price: "12.30", sku: "A" });
    expect(q.selling_price).toBe("12.30");
    expect(q.currency).toBe("MRU");
    expect(q).not.toHaveProperty("sku");
  });
  it("labels the main estimate in Turkish", () =>
    expect(translate("Estimated profit before income tax", "tr")).toBe(
      "Gelir vergisi öncesi tahmini kâr",
    ));
});
