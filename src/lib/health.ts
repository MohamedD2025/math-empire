/**
 * Minimal liveness response for uptime monitors and deployment smoke tests.
 * Deliberately does not expose configuration, secrets, user data, or backend
 * connectivity details. A 200 response means the application server is running.
 */
export function createHealthResponse(): Response {
  return new Response(JSON.stringify({ status: "ok" }), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "x-content-type-options": "nosniff",
    },
  });
}
