import { makeRequest } from "../makeRequest";

export interface ContactMessageInput {
  name: string;
  email: string;
  message: string;
  idempotencyKey: string;
}

export interface ContactMessageResponse {
  message: string;
}

// POST /contact. No login required, since people who can't sign in most
// need support. Reuse idempotencyKey when resending the same message so it
// isn't delivered twice.
export async function sendContactMessage({
  name,
  email,
  message,
  idempotencyKey,
}: ContactMessageInput): Promise<ContactMessageResponse> {
  const { data } = await makeRequest.post<ContactMessageResponse>("/contact", {
    name,
    email,
    message,
    idempotencyKey,
  });
  return data;
}
