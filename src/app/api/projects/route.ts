import { NextResponse } from "next/server";
import { getGitHubProjects } from "@/lib/github";

// Rendered per request so an error response is never cached. The GitHub data
// itself is cached for 1 hour in src/lib/github.ts.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = await getGitHubProjects();
    return NextResponse.json(payload, { status: payload.errors.length > 0 ? 502 : 200 });
  } catch (error) {
    console.error("Failed to sync GitHub projects:", error);
    return NextResponse.json(
      {
        projects: [],
        errors: ["Unexpected error while syncing GitHub repositories."],
      },
      { status: 500 }
    );
  }
}
