// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { makeRequest } from "../makeRequest";

// POST /contact — public, no auth. A visitor who can't sign in is exactly
// who most needs to reach support, so this deliberately doesn't require a
// session (see wrhseapi's routes/contact.route.js).
//
// idempotencyKey: one per message, reused if the same message is resent
// after a failure, so a resend whose first attempt landed isn't stored and
// emailed to support twice (see Contact.jsx).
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
