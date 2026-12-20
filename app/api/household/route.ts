import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const ChildSchema = z.object({
  id: z.string().uuid().optional(),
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
    .optional(),
});

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = ChildSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid child data" }, { status: 400 });

  const { data: child, error } = await supabase
    .from("children")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      age: parsed.data.age ?? null,
      grade: parsed.data.grade ?? null,
    })
    .select()
    .single();

  if (error || !child) return NextResponse.json({ error: error?.message || "Failed" }, { status: 500 });

  if (parsed.data.extra_classes?.length) {
    await supabase.from("extra_classes").insert(
      parsed.data.extra_classes.map((ec) => ({
        user_id: user.id,
        child_id: child.id,
        class_type: ec.class_type,
        amount: ec.amount,
        frequency: ec.frequency,
        due_day: ec.due_day ?? 5,
      }))
    );
  }

  return NextResponse.json({ child }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await supabase.from("extra_classes").delete().eq("child_id", id).eq("user_id", user.id);
  const { error } = await supabase.from("children").delete().eq("id", id).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
