import { describe, expect, it } from "vitest";
import { parseProjectYear, sortProjectsByYear } from "@/src/utils/projectYear";
import { GithubProject } from "@/src/types/Types";

const project = (Name: string, Year: string): GithubProject => ({
  Name,
  Year,
  MadeAt: "",
  Image: "",
  Description: { de: "", en: "" },
  BuiltWith: [],
  Link: "",
  frontPage: false,
});

describe("parseProjectYear", () => {
  it("orders by year, then month", () => {
    expect(parseProjectYear("01-2024")).toBeLessThan(parseProjectYear("02-2024"));
    expect(parseProjectYear("12-2023")).toBeLessThan(parseProjectYear("01-2024"));
    expect(parseProjectYear("3-2024")).toBe(parseProjectYear("03-2024"));
  });

  it("returns NaN for malformed values", () => {
    for (const bad of ["", "2024", "00-2024", "13-2024", "MAR-2024"]) {
      expect(parseProjectYear(bad)).toBeNaN();
    }
  });
});

describe("sortProjectsByYear", () => {
  const input = [
    project("b", "08-2023"),
    project("broken", "?"),
    project("c", "03-2026"),
    project("a", "11-2022"),
  ];

  it("sorts ascending and descending without mutating input", () => {
    expect(sortProjectsByYear(input, "asc").map((p) => p.Name)).toEqual([
      "a",
      "b",
      "c",
      "broken",
    ]);
    expect(sortProjectsByYear(input, "desc").map((p) => p.Name)).toEqual([
      "c",
      "b",
      "a",
      "broken",
    ]);
    expect(input[0].Name).toBe("b");
  });
});
