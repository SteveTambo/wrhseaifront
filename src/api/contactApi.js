// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { makeRequest } from "../makeRequest";

// POST /contact. No login required, since people who can't sign in most
// need support. Reuse idempotencyKey when resending the same message so it
// isn't delivered twice.
export async function sendContactMessage({
  name,
  email,
  message,
  idempotencyKey,
}) {
  const { data } = await makeRequest.post("/contact", {
    name,
    email,
    message,
    idempotencyKey,
  });
  return data; // { message }
}
