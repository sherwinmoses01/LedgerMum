import { NextResponse } from "next/server";
import { requireAuthedUser } from "@/lib/plan-loader";
import { addDays, clampDemoDate, getAppToday } from "@/lib/clock";

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const days = Math.max(-30, Math.min(30, Number(searchParams.get("days") ?? 3) || 3));

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile?.is_demo) {
    return NextResponse.json({ error: "Demo clock is only available for demo accounts" }, { status: 400 });
  }

  const current = getAppToday(profile);
  const nextDate = clampDemoDate(addDays(current, days));

  const { error } = await supabase.from("profiles").update({ demo_as_of: nextDate }).eq("id", user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, demoAsOf: nextDate });
}
