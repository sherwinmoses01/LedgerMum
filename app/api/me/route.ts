import { NextResponse } from "next/server";
import { requireAuthedUser } from "@/lib/plan-loader";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  let googleConnected = false;
  const admin = createAdminClient();
  if (admin) {
    const { data: conn } = await admin
      .from("google_connections")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    googleConnected = Boolean(conn?.user_id);
  }
  return NextResponse.json({ user: { id: user.id, email: user.email }, profile, googleConnected });
}

export async function DELETE() {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Account deletion requires SUPABASE_SERVICE_ROLE_KEY on the server." },
      { status: 500 }
    );
  }

  await supabase.auth.signOut();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
