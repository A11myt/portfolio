import { describe, expect, it } from "vitest";
import { DateConverter } from "@/src/utils/DateConverter";

describe("DateConverter", () => {
  it("formats MM-YYYY per language", () => {
    expect(DateConverter("de", "03-2026")).toBe("MÄR - 2026");
    expect(DateConverter("en", "03-2026")).toBe("MAR - 2026");
    expect(DateConverter("de", "12-2019")).toBe("DEZ - 2019");
  });

  it("returns malformed input unchanged", () => {
    expect(DateConverter("en", "")).toBe("");
    expect(DateConverter("en", "13-2020")).toBe("13-2020");
    expect(DateConverter("en", "2020")).toBe("2020");
  });
});
