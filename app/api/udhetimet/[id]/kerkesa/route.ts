import { auth } from "@/lib/auth";
import { krijoKerkese, lexoGjendjenKerkesave, pranoKerkesen, validoKerkeseId } from "@/lib/kerkesa";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const MAX_BODY = 1024;

function identiteti(session: Awaited<ReturnType<typeof auth>>) {
  const id = session?.user?.id;
  return id && /^\d+$/.test(id) ? id : null;
}

function gabim(error: string, status: number) {
  return Response.json({ error }, { status, headers });
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const userId = identiteti(await auth());
  if (!userId) return gabim("Duhet të jesh i kyçur.", 401);
  const { id } = await context.params;
  if (!validoKerkeseId(id)) return gabim("ID-ja e udhëtimit nuk është e vlefshme.", 400);
  try {
    const state = await lexoGjendjenKerkesave(id, userId);
    if (!state) return gabim("Udhëtimi nuk u gjet.", 404);
    return Response.json(state, { headers });
  } catch { return gabim("Gjendja nuk u lexua.", 503); }
}

// Përdoruesi vjen vetëm nga sesioni; pronari dhe vendet vetëm nga databaza.
// Trupi pranon vetëm { action, requestId } — role, ownerId ose vende injorohen.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const userId = identiteti(await auth());
  if (!userId) return gabim("Duhet të jesh i kyçur.", 401);
  const { id } = await context.params;
  if (!validoKerkeseId(id)) return gabim("ID-ja e udhëtimit nuk është e vlefshme.", 400);
  if (!request.headers.get("content-type")?.includes("application/json")) return gabim("Kërkesa duhet të jetë JSON.", 415);
  const text = await request.text();
  if (text.length > MAX_BODY) return gabim("Trupi i kërkesës është shumë i madh.", 413);
  let body: unknown;
  try { body = JSON.parse(text); } catch { return gabim("Trupi i kërkesës nuk është JSON i vlefshëm.", 400); }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return gabim("Trupi i kërkesës duhet të jetë objekt.", 400);
  const { action, requestId } = body as { action?: unknown; requestId?: unknown };
  try {
    if (action === "accept") {
      if (!validoKerkeseId(requestId)) return gabim("ID-ja e kërkesës nuk është e vlefshme (vetëm shifra, 1–18).", 400);
      return Response.json({ accepted: await pranoKerkesen(requestId, userId, id) }, { headers });
    }
    if (action !== "create") return gabim("Veprimi nuk është i vlefshëm. Lejohen vetëm \"create\" ose \"accept\".", 400);
    const created = await krijoKerkese(id, userId);
    return Response.json({ request: created }, { status: 201, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UDHETIMI_NUK_EKZISTON_OSE_PRONESIA") return gabim("Udhëtimi nuk u gjet.", 404);
    if (message === "PRONARI_NUK_KERKON") return gabim("Je shoferi i këtij udhëtimi; nuk mund të kërkosh vend në udhëtimin tënd.", 403);
    if (message === "NUK_JE_PRONAR") return gabim("Vetëm shoferi pronar i këtij udhëtimi mund ta pranojë kërkesën.", 403);
    if (message === "NUK_KA_VENDE") return gabim("Nuk ka më vende të lira. Rifresko faqen për gjendjen e re.", 409);
    if (message === "KERKESA_NUK_EKZISTON") return gabim("Kërkesa nuk u gjet në këtë udhëtim.", 404);
    return gabim("Veprimi nuk u krye. Provo përsëri pas pak.", 500);
  }
}
