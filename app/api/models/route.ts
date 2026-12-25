import { auth } from "@/lib/auth"
import { listNimModels, probeNimModel } from "@/lib/nim"
import { availableNimModels } from "@/lib/nim-models"
import { canChat } from "@/lib/roles"

// The chat models that are really usable: the curated list narrowed to what
// the catalogue still publishes and answers. The browser calls this once a
// session and keeps the ids in sessionStorage; a failed call leaves the
// static list in place.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) {
    return Response.json({ error: "not signed in" }, { status: 401 })
  }
  if (!canChat(session.user.role)) {
    return Response.json({ error: "forbidden" }, { status: 403 })
  }

  try {
    const candidates = availableNimModels(await listNimModels())
    const usable = await Promise.all(
      candidates.map(async (model) =>
        (await probeNimModel(model.id)) ? model.id : null
      )
    )
    return Response.json({
      models: usable.filter((id): id is string => id !== null),
    })
  } catch (error) {
    console.error("models: the catalogue is unavailable", error)
    return Response.json(
      { error: "the model catalogue is unavailable" },
      { status: 502 }
    )
  }
}
