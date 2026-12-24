import { getDb } from "@/db/client";
import { handleRouteError } from "@/lib/api-error";
import { requireSessionCaller } from "@/lib/caller";
import { getNewOrderEvents } from "@/services/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const POLL_INTERVAL_MS = 2_000;
const PING_INTERVAL_MS = 15_000;
const MAX_STREAM_MS = 50_000;

function formatSseEvent(
  id: number,
  data: {
    order_id: string;
    status: string;
    at: string;
    minutes_remaining: number;
  },
): string {
  return `id: ${id}\nevent: status\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const auth = await requireSessionCaller(request);
  if (auth.response) return auth.response;

  const { id: orderId } = await context.params;
  const db = getDb();

  // Verify ownership upfront so foreign/missing order returns 404 before opening stream
  try {
    await getNewOrderEvents(db, auth.caller.userId, orderId);
  } catch (err) {
    return handleRouteError(err);
  }

  const lastEventHeader = request.headers.get("last-event-id");
  const initialLastId = lastEventHeader ? Number.parseInt(lastEventHeader, 10) : 0;
  let lastSentId = Number.isFinite(initialLastId) ? initialLastId : 0;

  const encoder = new TextEncoder();
  const startedAt = Date.now();
  let lastPingAt = startedAt;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: string) => {
        if (!closed) {
          controller.enqueue(encoder.encode(chunk));
        }
      };

      const finish = () => {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // stream already closed by client
          }
        }
      };

      request.signal.addEventListener("abort", finish);

      while (!closed && Date.now() - startedAt < MAX_STREAM_MS) {
        try {
          const { order, events } = await getNewOrderEvents(
            db,
            auth.caller.userId,
            orderId,
          );

          for (const ev of events) {
            if (ev.id > lastSentId) {
              send(
                formatSseEvent(ev.id, {
                  order_id: order.id,
                  status: ev.status,
                  at: ev.at,
                  minutes_remaining: order.minutes_remaining,
                }),
              );
              lastSentId = ev.id;
            }
          }

          if (order.status === "DELIVERED" || order.status === "CANCELLED") {
            finish();
            return;
          }

          const nowMs = Date.now();
          if (nowMs - lastPingAt >= PING_INTERVAL_MS) {
            send(": ping\n\n");
            lastPingAt = nowMs;
          }
        } catch {
          finish();
          return;
        }

        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      }

      finish();
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
