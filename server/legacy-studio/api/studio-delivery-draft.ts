import type { IncomingMessage, ServerResponse } from "node:http";
import { makeStudioDeliveryDraft } from "./_studio-delivery-draft";
import { readStudioJson, requireStudioLabAccess, studioReply } from "./_studio-lab-access";

type Request = IncomingMessage & { body?: unknown };

/** Internal-only, stateless DRY RUN. It has no Git API calls and cannot release paid code. */
export default async function handler(req: Request, res: ServerResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return studioReply(res, 405, { error: "Method not allowed." });
  }
  if (!requireStudioLabAccess(req, res)) return;
  try {
    const body = await readStudioJson(req, 500_000);
    const draft = makeStudioDeliveryDraft(body);
    return studioReply(res, 200, { ok: true, draft });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not prepare the delivery draft.";
    if (error instanceof SyntaxError) return studioReply(res, 400, { error: "Malformed JSON." });
    return studioReply(res, 422, { error: message.slice(0, 220) });
  }
}
