import { makeRequest } from "../makeRequest";

// POST /contact — public, no auth. A visitor who can't sign in is exactly
// who most needs to reach support, so this deliberately doesn't require a
// session (see wrhseapi's routes/contact.route.js).
export async function sendContactMessage({ name, email, message }) {
  const { data } = await makeRequest.post("/contact", { name, email, message });
  return data; // { message }
}
