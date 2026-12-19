import { getBuiltinLecture, listBuiltinLectures } from "@/lib/lectures";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (id) {
    const lecture = getBuiltinLecture(id);
    if (!lecture) return Response.json({ error: "Unknown lecture pack." }, { status: 404 });
    return Response.json({ lecture });
  }
  return Response.json({ lectures: listBuiltinLectures() });
}
