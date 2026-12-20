import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser, loadPlanContext } from "@/lib/plan-loader";
import { synthesizeSpeech } from "@/lib/elevenlabs";

const SpeakSchema = z.object({
  text: z.string().min(1).max(240),
  language: z.enum(["en", "ta"]).default("en"),
});

export async function POST(request: Request) {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = SpeakSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid text" }, { status: 400 });

  const ctx = await loadPlanContext(user.id);
  const result = await synthesizeSpeech(user.id, ctx.asOf, parsed.data.text, parsed.data.language);

  if ("fallback" in result) {
    return NextResponse.json(result, { status: 200 });
  }

  return new NextResponse(new Uint8Array(result.audio), {
    status: 200,
    headers: {
      "Content-Type": result.contentType,
      "X-TTS-Cached": result.cached ? "1" : "0",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
