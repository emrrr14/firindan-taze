<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Server logic lives in TanStack server functions (`src/lib/*.functions.ts` + `*.server.ts`), one per AI tool; this stack does not use Supabase edge functions.
- AI calls go through `@lovable.dev/ai-gateway` on the server only; the model id lives in one constant in `src/lib/ai-model.server.ts`. Why: single place to swap models.
- Model output is requested as strict JSON schema and re-validated with zod (schemas in `src/lib/plan-schema.ts`); one automatic retry, then a typed error code.
- Never log or persist user-entered text on the server. Why: privacy promise shown in the app.
- Shared lesson context (sinif, konu, ders) lives in `src/lib/lesson-context.tsx` and localStorage; tools read it from there.
- Design tokens are the exact hex palette in `src/styles.css`; no uppercase text transforms (Turkish İ).
