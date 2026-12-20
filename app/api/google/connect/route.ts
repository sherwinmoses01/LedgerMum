import { NextResponse } from "next/server";
import { requireAuthedUser } from "@/lib/plan-loader";
import { getGoogleOAuthUrl } from "@/lib/google";

export async function GET() {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = getGoogleOAuthUrl(user.id);
  if (!url) {
    return NextResponse.json(
      { error: "Google OAuth client is not configured in environment variables yet." },
      { status: 501 }
    );
  }

  return NextResponse.redirect(url);
}
