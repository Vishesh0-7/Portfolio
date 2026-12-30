import { FeaturedRepoOverride } from "@/types/github";

// All public repos appear automatically. The lists below are optional manual
// controls; repo names are matched case-insensitively.

/** Repos to keep off the site. Takes precedence over `alwaysIncludeRepos`. */
export const hiddenRepos: string[] = [
  "FA25-IS601",
  "Date",
  "QR_CodeMaker",
];

/**
 * Repos to show even though they are a fork, archived, empty, or the profile
 * README. Private repos are never shown, even if listed here.
 */
export const alwaysIncludeRepos: string[] = [
  "Aurora-AI-Invoice-Generator", // fork
  "CS698_Project_TrelloPlus", // fork
];

/** Optional display settings. Repos without an entry use the defaults. */
export const featuredRepoOverrides: Record<string, FeaturedRepoOverride> = {
  "Aurora-AI-Invoice-Generator": {
    displayName: "Aurora AI Invoice Generator",
    category: "Full-Stack / AI",
    pinned: true,
  },
  "Autonomous-Fleet-Simulator": {
    displayName: "Autonomous Fleet Simulator",
    category: "Robotics / Simulation",
    pinned: true,
  },
  "Github-Analyzer": {
    displayName: "GitHub Analyzer",
    category: "Data Visualization",
    pinned: true,
  },
  SchedLab: {
    displayName: "OS Scheduling Simulator",
    category: "Systems / Web App",
    pinned: true,
  },
  vetgraph: {
    displayName: "VetGraph",
    category: "AI / Knowledge Graphs",
    pinned: true,
  },
  "Microglia-Morphology": {
    displayName: "Microglia Morphology Analysis",
    category: "Machine Learning",
    pinned: true,
  },
  "AuRA-Discovery": {
    displayName: "AuRA Discovery",
    category: "AI / Research",
  },
  "CS698_Project_TrelloPlus": {
    displayName: "TrelloPlus (CS698)",
    category: "Frontend / Tools",
  },
  "Portfolio": {
    displayName: "Portfolio Website",
    category: "Web / Personal",
    pinned: true,
  },
  "fastapi-sqlalchemy-calculator": {
    displayName: "Full-Stack Calculator",
    category: "Backend / API",
  },
  "Automated-EDA": {
    displayName: "Automated EDA Tool",
    category: "Data Science",
  },
  "Chicago-Crime-Analysis": {
    displayName: "Chicago Crime Analysis",
    category: "Big Data / Analytics",
  },
};
