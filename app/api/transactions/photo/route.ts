import { NextResponse } from "next/server";
import { requireAuthedUser } from "@/lib/plan-loader";
import { readBillPhotoWithGemini } from "@/lib/gemini";

export async function POST(request: Request) {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please attach a bill image" }, { status: 400 });
  }
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Image must be under 5 MB" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const extracted = await readBillPhotoWithGemini(
    buffer.toString("base64"),
    file.type || "image/jpeg"
  );

  if (!extracted) {
    return NextResponse.json(
      {
        prefill: null,
        message: "Bill reader is unavailable right now — please enter the amount manually.",
      },
      { status: 200 }
    );
  }

  return NextResponse.json({ prefill: extracted });
}
