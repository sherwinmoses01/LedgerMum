import { NextResponse } from "next/server";
import { requireAuthedUser } from "@/lib/plan-loader";
import { getGoogleOAuthUrl } from "@/lib/google";

export async function GET(request: Request) {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { origin } = new URL(request.url);
  const url = getGoogleOAuthUrl(user.id);
  if (!url) {
    return NextResponse.redirect(`${origin}/profile?google=not_configured`);
  }

  return NextResponse.redirect(url);
}
