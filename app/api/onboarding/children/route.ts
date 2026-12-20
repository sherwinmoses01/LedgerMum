import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const Schema = z.object({
  children: z.array(
    z.object({
      name: z.string().min(1).max(60),
      age: z.number().int().min(0).max(25).nullable().optional(),
      grade: z.string().max(30).nullable().optional(),
      extra_classes: z
        .array(
          z.object({
            class_type: z.string().min(1).max(60),
            amount: z.number().min(0).max(200000),
            frequency: z.enum(["monthly", "quarterly", "yearly"]).default("monthly"),
            due_day: z.number().int().min(1).max(31).nullable().optional(),
          })
        )
        .default([]),
    })
  ),
  dependants: z.array(z.string().min(1).max(60)).default([]),
});

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid household data" }, { status: 400 });

  // Replace existing household rows for idempotent onboarding
  await supabase.from("extra_classes").delete().eq("user_id", user.id);
  await supabase.from("children").delete().eq("user_id", user.id);
  await supabase.from("dependants").delete().eq("user_id", user.id);

  for (const child of parsed.data.children) {
    const { data: insertedChild, error } = await supabase
      .from("children")
      .insert({
        user_id: user.id,
        name: child.name,
        age: child.age ?? null,
        grade: child.grade ?? null,
      })
      .select()
      .single();

    if (error || !insertedChild) continue;

    if (child.extra_classes.length > 0) {
      await supabase.from("extra_classes").insert(
        child.extra_classes.map((ec) => ({
          user_id: user.id,
          child_id: insertedChild.id,
          class_type: ec.class_type,
          amount: ec.amount,
          frequency: ec.frequency,
          due_day: ec.due_day ?? 5,
        }))
      );
    }
  }

  if (parsed.data.dependants.length > 0) {
    await supabase.from("dependants").insert(
      parsed.data.dependants.map((label) => ({ user_id: user.id, label }))
    );
  }

  return NextResponse.json({ ok: true });
}
