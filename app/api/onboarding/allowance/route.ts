import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const Schema = z.object({
  monthly_amount: z.number().min(0).max(500_000),
  protected: z.boolean().default(true),
});

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid allowance" }, { status: 400 });

  const { data, error } = await supabase
    .from("allowances")
    .upsert({ user_id: user.id, ...parsed.data })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ allowance: data });
}
