import { NextResponse } from "next/server";
import { exchangeCodeForTokens } from "@/lib/google";
import { requireAuthedUser } from "@/lib/plan-loader";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const { user } = await requireAuthedUser();

  if (!user || !code) {
    return NextResponse.redirect(`${origin}/profile?google=error`);
  }

  const tokens = await exchangeCodeForTokens(code);
  const admin = createAdminClient();
  if (!tokens?.refresh_token || !admin) {
    return NextResponse.redirect(`${origin}/profile?google=missing_token`);
  }

  await admin.from("google_connections").upsert({
    user_id: user.id,
    refresh_token: tokens.refresh_token,
    scopes: tokens.scope ?? null,
    updated_at: new Date().toISOString(),
  });

  return NextResponse.redirect(`${origin}/profile?google=connected`);
}
