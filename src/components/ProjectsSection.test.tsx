import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ProjectsSection } from "./ProjectsSection";
import { GitHubProject } from "@/types/github";

const project: GitHubProject = {
  name: "demo",
  displayName: "Demo",
  description: "A demo",
  fullDescription: "A demo",
  githubUrl: "https://github.com/testuser/demo",
  stars: 0,
  updatedAt: "2026-01-01T00:00:00Z",
  languages: [],
  topics: [],
  pinned: false,
  category: "GitHub Repository",
};

const NO_MATCH = /No repositories match/;
const NO_PROJECTS = /No projects to show/;
const LOADING = /Loading GitHub repositories/;

const stubPayload = (projects: GitHubProject[], errors: string[] = []) =>
  vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => ({ projects, errors }) })));

describe("ProjectsSection states", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows only the loading state while fetching", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<ProjectsSection />);
    expect(screen.getByText(LOADING)).toBeInTheDocument();
    expect(screen.queryByText(NO_MATCH)).toBeNull();
    expect(screen.queryByText(NO_PROJECTS)).toBeNull();
  });

  it("shows only the error state when the sync fails", async () => {
    stubPayload([], ["GitHub is down"]);
    render(<ProjectsSection />);
    expect(await screen.findByText("GitHub is down")).toBeInTheDocument();
    expect(screen.queryByText(LOADING)).toBeNull();
    expect(screen.queryByText(NO_MATCH)).toBeNull();
    expect(screen.queryByText(NO_PROJECTS)).toBeNull();
  });

  it("shows the no-projects state when there are none", async () => {
    stubPayload([]);
    render(<ProjectsSection />);
    expect(await screen.findByText(NO_PROJECTS)).toBeInTheDocument();
    expect(screen.queryByText(NO_MATCH)).toBeNull();
  });

  it("shows the no-match state only when filters exclude everything", async () => {
    stubPayload([project]);
    render(<ProjectsSection />);
    expect(await screen.findByText("Demo")).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.change(screen.getByPlaceholderText(/Search repos/), { target: { value: "zzz" } });
    expect(screen.getByText(NO_MATCH)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Clear filters"));
    expect(screen.getByText("Demo")).toBeInTheDocument();
  });
});
