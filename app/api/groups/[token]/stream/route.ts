import { getDb } from "@/db/client";
import { handleRouteError } from "@/lib/api-error";
import { getGroupVersion } from "@/services/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
): Promise<Response> {
  const { token } = await context.params;
  const db = getDb();

  let initial: Awaited<ReturnType<typeof getGroupVersion>>;
  try {
    initial = await getGroupVersion(db, token);
  } catch (err) {
    return handleRouteError(err);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let lastVersion = initial.version;
      let lastPing = Date.now();
      const deadline = Date.now() + 50_000;

      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // stream closed
        }
      };

      send(
        `id: ${initial.version}\nevent: version\ndata: ${JSON.stringify(initial)}\n\n`,
      );

      while (Date.now() < deadline && !request.signal.aborted) {
        await new Promise((r) => setTimeout(r, 2000));
        if (request.signal.aborted) break;

        try {
          const cur = await getGroupVersion(db, token);
          if (cur.version !== lastVersion || cur.expired) {
            lastVersion = cur.version;
            send(
              `id: ${cur.version}\nevent: version\ndata: ${JSON.stringify(cur)}\n\n`,
            );
            if (cur.status === "ordered" || cur.status === "closed" || cur.expired) {
              break;
            }
          } else if (Date.now() - lastPing >= 15_000) {
            lastPing = Date.now();
            send(`: ping\n\n`);
          }
        } catch {
          break;
        }
      }

      try {
        controller.close();
      } catch {
        // already closed
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
