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
- **MODY AI provider.** MODY calls Google's Gemini API directly from server-side code using
  `GEMINI_API_KEY`; never expose this key to browser code. Other AI features may continue using
  the shared AI gateway unless they are explicitly migrated.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Math Empire source preservation
- Keep the imported application in the existing TanStack Start file-route structure; preserve its route, component, feature, and asset locations.
- Preserve the shared logo assets and Android icon archive pointer, original question diagrams, and PDF page crops as supplied.
- Keep shared storage reads scoped to accessible records and user-owned folders; retain the teacher authorization helpers behind server handlers.
- Keep MODY response cleanup in a pure helper shared by server persistence and chat rendering so old and new replies display consistently.
