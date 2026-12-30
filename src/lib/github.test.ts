import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { normalizeLanguages, buildDisplayName, getGitHubProjects, shouldShowRepo } from "./github";

// unstable_cache needs a Next.js server; run the wrapped function directly.
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

describe("normalizeLanguages", () => {
  it("sorts languages by byte count descending", () => {
    const result = normalizeLanguages({ JavaScript: 100, TypeScript: 500, CSS: 50 });
    expect(result.map((l) => l.name)).toEqual(["TypeScript", "JavaScript", "CSS"]);
  });

  it("attaches known colors and omits unknown ones", () => {
    const result = normalizeLanguages({ TypeScript: 10, Brainfuck: 5 });
    expect(result.find((l) => l.name === "TypeScript")?.color).toBe("#3178c6");
    expect(result.find((l) => l.name === "Brainfuck")?.color).toBeUndefined();
  });

  it("returns an empty array for an empty payload", () => {
    expect(normalizeLanguages({})).toEqual([]);
  });
});

describe("buildDisplayName", () => {
  it("replaces dashes and underscores with spaces and title-cases words", () => {
    expect(buildDisplayName("my-cool_project")).toBe("My Cool Project");
  });

  it("collapses repeated separators", () => {
    expect(buildDisplayName("foo--bar__baz")).toBe("Foo Bar Baz");
  });

  it("handles a single word", () => {
    expect(buildDisplayName("portfolio")).toBe("Portfolio");
  });
});

const makeRepo = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  private: false,
  fork: false,
  archived: false,
  size: 10,
  description: "  A test repo  ",
  html_url: `https://github.com/testuser/${name}`,
  homepage: null,
  stargazers_count: 3,
  created_at: "2025-01-01T00:00:00Z",
  updated_at: "2026-06-01T00:00:00Z",
  pushed_at: "2026-01-01T00:00:00Z",
  language: "TypeScript",
  topics: ["nextjs"],
  languages_url: `https://api.github.com/repos/testuser/${name}/languages`,
  ...extra,
});

const reply = (status: number, body: unknown = {}) =>
  ({ ok: status === 200, status, json: async () => body }) as Response;

describe("shouldShowRepo", () => {
  const none = new Set<string>();

  it.each([
    ["fork", { fork: true }],
    ["archived", { archived: true }],
    ["empty", { size: 0 }],
  ])("skips a repo that is %s unless always included", (_label, extra) => {
    const repo = makeRepo("My-Repo", extra);
    expect(shouldShowRepo(repo, "testuser", none, none)).toBe(false);
    expect(shouldShowRepo(repo, "testuser", none, new Set(["my-repo"]))).toBe(true);
  });

  it("skips the profile README repo case-insensitively", () => {
    expect(shouldShowRepo(makeRepo("TestUser"), "testuser", none, none)).toBe(false);
  });

  it("never shows a private repo, even when always included", () => {
    const repo = makeRepo("Secret", { private: true });
    expect(shouldShowRepo(repo, "testuser", none, new Set(["secret"]))).toBe(false);
  });

  it("hides hidden repos, even when always included", () => {
    const names = new Set(["my-repo"]);
    expect(shouldShowRepo(makeRepo("My-Repo"), "testuser", names, names)).toBe(false);
  });
});

describe("getGitHubProjects", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.GITHUB_USERNAME = "testuser";
    delete process.env.GITHUB_TOKEN;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns an error and no projects when GITHUB_USERNAME is missing", async () => {
    delete process.env.GITHUB_USERNAME;
    const result = await getGitHubProjects();
    expect(result.projects).toEqual([]);
    expect(result.errors[0]).toMatch(/GITHUB_USERNAME/);
  });

  it("maps new repos with fallbacks and applies overrides case-insensitively", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/languages")
          ? reply(200, { CSS: 1, TypeScript: 100 })
          : reply(200, [makeRepo("brand-new"), makeRepo("SCHEDLAB"), makeRepo("secret", { private: true })])
      )
    );

    const { projects, errors } = await getGitHubProjects();

    expect(errors).toEqual([]);
    expect(projects.map((p) => p.name)).toEqual(["brand-new", "SCHEDLAB"]);
    expect(projects[0]).toMatchObject({
      displayName: "Brand New",
      description: "A test repo",
      category: "GitHub Repository",
      pinned: false,
      stars: 3,
      updatedAt: "2026-01-01T00:00:00Z",
    });
    expect(projects[0].languages.map((l) => l.name)).toEqual(["TypeScript", "CSS"]);
    expect(projects[1]).toMatchObject({ displayName: "OS Scheduling Simulator", pinned: true });
  });

  it("follows pagination", async () => {
    const all = Array.from({ length: 101 }, (_, i) => makeRepo(`repo-${i}`));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("/languages")) return reply(200, {});
        const page = Number(new URL(url).searchParams.get("page"));
        return reply(200, all.slice((page - 1) * 100, page * 100));
      })
    );

    expect((await getGitHubProjects()).projects).toHaveLength(101);
  });

  it("falls back to the primary language when the languages request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => (url.endsWith("/languages") ? reply(500) : reply(200, [makeRepo("one")])))
    );

    const { projects, errors } = await getGitHubProjects();

    expect(errors).toEqual([]);
    expect(projects[0].languages).toEqual([{ name: "TypeScript", bytes: 0, color: "#3178c6" }]);
  });

  it("returns an error when the repo list request fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply(500)));

    const result = await getGitHubProjects();

    expect(result.projects).toEqual([]);
    expect(result.errors).toHaveLength(1);
  });

  it.each([401, 403])("retries without the token on %i", async (status) => {
    process.env.GITHUB_TOKEN = "test-token";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: { headers: Record<string, string> }) => {
        if (init.headers.Authorization) return reply(status);
        return url.endsWith("/languages") ? reply(200, {}) : reply(200, [makeRepo("one")]);
      })
    );

    expect((await getGitHubProjects()).projects).toHaveLength(1);
  });

  it("does not log the token when a request throws", async () => {
    process.env.GITHUB_TOKEN = "test-token";
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("bad header: Bearer test-token"))));

    const result = await getGitHubProjects();

    expect(JSON.stringify([result, vi.mocked(console.error).mock.calls])).not.toContain("test-token");
  });
});
