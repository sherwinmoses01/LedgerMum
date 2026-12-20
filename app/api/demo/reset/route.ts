import { NextResponse } from "next/server";
import { requireAuthedUser } from "@/lib/plan-loader";
import { DEMO_MIN_DATE } from "@/lib/clock";

export async function POST() {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase.from("profiles").select("is_demo").eq("id", user.id).maybeSingle();
  if (!profile?.is_demo) {
    return NextResponse.json({ error: "Demo clock is only available for demo accounts" }, { status: 400 });
  }

  const { error } = await supabase.from("profiles").update({ demo_as_of: DEMO_MIN_DATE }).eq("id", user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, demoAsOf: DEMO_MIN_DATE });
}
