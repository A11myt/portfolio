import { describe, expect, it } from "vitest";
import { collectSkills, cvProjects, displayUrl } from "@/src/lib/cv";
import type { GithubProject, Job } from "@/src/types/Types";

const project = (over: Partial<GithubProject>): GithubProject => ({
  Year: "01-2024",
  Name: "P",
  MadeAt: "",
  Image: "",
  Description: { de: "d", en: "e" },
  BuiltWith: [],
  Link: "https://example.com",
  frontPage: true,
  ...over,
});

const job = (Stack: string[]): Job => ({
  Company: "C",
  Belonging: "2020",
  Description: { de: "d", en: "e" },
  Stack,
});

describe("cvProjects", () => {
  it("keeps the front-page projects, newest first, malformed years last", () => {
    const result = cvProjects([
      project({ Name: "old", Year: "03-2020" }),
      project({ Name: "hidden", Year: "01-2030", frontPage: false }),
      project({ Name: "bad", Year: "soon" }),
      project({ Name: "new", Year: "11-2025" }),
    ]);
    expect(result.map((p) => p.Name)).toEqual(["new", "old", "bad"]);
  });
});

describe("collectSkills", () => {
  it("orders by frequency, then first appearance, merging case variants", () => {
    const skills = collectSkills(
      [job(["PHP", "React", " css "]), job(["react", "C#"])],
      [project({ BuiltWith: ["C#", "Lua", ""] })],
    );
    expect(skills).toEqual(["React", "C#", "PHP", "css", "Lua"]);
  });
});

describe("displayUrl", () => {
  it("drops protocol, www and trailing slashes", () => {
    expect(displayUrl("https://www.linkedin.com/in/someone/")).toBe("linkedin.com/in/someone");
    expect(displayUrl("http://github.com/A11myt")).toBe("github.com/A11myt");
  });
});
