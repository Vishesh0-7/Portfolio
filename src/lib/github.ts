import { unstable_cache } from "next/cache";
import { alwaysIncludeRepos, featuredRepoOverrides, hiddenRepos } from "@/data/featuredRepos";
import { GitHubLanguage, GitHubProject, GitHubProjectsResponse } from "@/types/github";

export type GitHubRepo = {
  name: string;
  private: boolean;
  fork: boolean;
  archived: boolean;
  size: number;
  description: string | null;
  html_url: string;
  homepage: string | null;
  stargazers_count: number;
  created_at: string;
  pushed_at: string | null;
  language: string | null;
  topics?: string[];
  languages_url: string;
};

const REVALIDATE_SECONDS = 3600;
const REPOS_PER_PAGE = 100;
const REQUEST_TIMEOUT_MS = 8000;

const githubHeaders = (token?: string) => ({
  Accept: "application/vnd.github+json",
  "User-Agent": "Portfolio-Projects-Sync",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

// Throws on failure so that unstable_cache never stores a failed response.
// Error messages must not include the original error, which could contain the
// Authorization header value.
async function fetchGitHubJson<T>(url: string): Promise<T> {
  const token = process.env.GITHUB_TOKEN?.trim();

  const request = async (authToken?: string) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        headers: githubHeaders(authToken),
        cache: "no-store", // cached by the unstable_cache wrappers below
        signal: controller.signal,
      });
      return { status: response.status, data: response.ok ? ((await response.json()) as T) : null };
    } catch (error) {
      const reason = error instanceof Error ? error.name : "unknown error";
      throw new Error(`GitHub API request errored for ${url}: ${reason}`);
    } finally {
      clearTimeout(timeout);
    }
  };

  let result = await request(token);
  if (token && (result.status === 401 || result.status === 403)) {
    result = await request();
  }

  if (result.data === null) {
    throw new Error(`GitHub API request failed for ${url}: ${result.status}`);
  }
  return result.data;
}

// Both wrappers serve the last good result while refreshing in the background,
// and keep it if the refresh throws. The list is cached as a whole so a failure
// part-way through pagination cannot replace it with a partial list.
const fetchPublicRepos = unstable_cache(
  async (owner: string): Promise<GitHubRepo[]> => {
    const repos: GitHubRepo[] = [];
    for (let page = 1; ; page++) {
      const batch = await fetchGitHubJson<GitHubRepo[]>(
        `https://api.github.com/users/${encodeURIComponent(owner)}/repos?type=owner&per_page=${REPOS_PER_PAGE}&page=${page}`
      );
      // Keep only the fields we use, and never let a private repo into the cache.
      for (const repo of batch) {
        if (repo.private) continue;
        repos.push({
          name: repo.name,
          private: repo.private,
          fork: repo.fork,
          archived: repo.archived,
          size: repo.size,
          description: repo.description,
          html_url: repo.html_url,
          homepage: repo.homepage,
          stargazers_count: repo.stargazers_count,
          created_at: repo.created_at,
          pushed_at: repo.pushed_at,
          language: repo.language,
          topics: repo.topics,
          languages_url: repo.languages_url,
        });
      }
      if (batch.length < REPOS_PER_PAGE) return repos;
    }
  },
  ["github-public-repos"],
  { revalidate: REVALIDATE_SECONDS }
);

const fetchRepoLanguages = unstable_cache(
  (languagesUrl: string) => fetchGitHubJson<Record<string, number>>(languagesUrl),
  ["github-repo-languages"],
  { revalidate: REVALIDATE_SECONDS }
);

const languageColors: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3776ab",
  Java: "#b07219",
  "C++": "#f34b7d",
  "C#": "#178600",
  CSS: "#663399",
  HTML: "#e34c26",
  SQL: "#e38c00",
  Rust: "#dea584",
  Go: "#00add8",
  PHP: "#4f5d95",
  Shell: "#89e051",
};

export function normalizeLanguages(payload: Record<string, number>): GitHubLanguage[] {
  return Object.entries(payload)
    .map(([name, bytes]) => ({ name, bytes, color: languageColors[name] }))
    .sort((left, right) => right.bytes - left.bytes);
}

export function buildDisplayName(repoName: string): string {
  return repoName
    .replace(/[-_]+/g, " ")
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const hiddenNames = new Set(hiddenRepos.map((name) => name.toLowerCase()));
const alwaysIncludeNames = new Set(alwaysIncludeRepos.map((name) => name.toLowerCase()));
const overridesByName = new Map(
  Object.entries(featuredRepoOverrides).map(([name, override]) => [name.toLowerCase(), override])
);

export function shouldShowRepo(
  repo: Pick<GitHubRepo, "name" | "private" | "fork" | "archived" | "size">,
  owner: string,
  hidden: ReadonlySet<string> = hiddenNames,
  alwaysInclude: ReadonlySet<string> = alwaysIncludeNames
): boolean {
  const name = repo.name.toLowerCase();
  if (repo.private || hidden.has(name)) return false;
  if (alwaysInclude.has(name)) return true;
  return !repo.fork && !repo.archived && repo.size > 0 && name !== owner.toLowerCase();
}

async function getRepoLanguages(repo: GitHubRepo): Promise<GitHubLanguage[]> {
  try {
    return normalizeLanguages(await fetchRepoLanguages(repo.languages_url));
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Failed to fetch repo languages.");
    return repo.language ? normalizeLanguages({ [repo.language]: 0 }) : [];
  }
}

export async function getGitHubProjects(): Promise<GitHubProjectsResponse> {
  const owner = process.env.GITHUB_USERNAME?.trim();

  if (!owner) {
    return {
      projects: [],
      errors: ["Missing GITHUB_USERNAME environment variable."],
    };
  }

  let repos: GitHubRepo[];
  try {
    repos = await fetchPublicRepos(owner);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Failed to fetch GitHub repositories.");
    return {
      projects: [],
      errors: ["Unable to load repositories from GitHub right now. Please try again later."],
    };
  }

  const projects = await Promise.all(
    repos
      .filter((repo) => shouldShowRepo(repo, owner))
      .map(async (repo): Promise<GitHubProject> => {
        const override = overridesByName.get(repo.name.toLowerCase()) ?? {};
        const languages = await getRepoLanguages(repo);
        const description = repo.description?.trim();

        return {
          name: repo.name,
          displayName: override.displayName ?? buildDisplayName(repo.name),
          description: description || "No description provided.",
          fullDescription: description || "This project is synced directly from its GitHub repository.",
          githubUrl: repo.html_url,
          demoUrl: override.demoUrl || repo.homepage || undefined,
          stars: repo.stargazers_count,
          updatedAt: repo.pushed_at ?? repo.created_at,
          primaryLanguage: repo.language ?? languages[0]?.name,
          languages,
          topics: repo.topics ?? [],
          pinned: override.pinned ?? false,
          category: override.category ?? "GitHub Repository",
        };
      })
  );

  return { projects, errors: [] };
}
