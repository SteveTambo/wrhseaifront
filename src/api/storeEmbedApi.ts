import { z } from "zod/mini";
import { http } from "./httpClient";

const embedOriginSchema = z.looseObject({
  id: z.string().check(z.minLength(1)),
  origin: z.string().check(z.minLength(1)),
  hostname: z.string().check(z.minLength(1)),
  challenge: z.string().check(z.minLength(1)),
  expiresAt: z.string(),
  verifiedAt: z.nullable(z.string()),
});

export type StoreEmbedOrigin = z.infer<typeof embedOriginSchema>;

export async function fetchStoreEmbedOrigins(): Promise<StoreEmbedOrigin[]> {
  const { data } = await http.get("/stores/me/embed-origins");
  return z.array(embedOriginSchema).parse(data.data);
}

export async function createStoreEmbedOrigin(
  origin: string,
): Promise<StoreEmbedOrigin> {
  const { data } = await http.post("/stores/me/embed-origins", { origin });
  return embedOriginSchema.parse(data.data);
}

export async function verifyStoreEmbedOrigin(
  id: string,
): Promise<StoreEmbedOrigin> {
  const { data } = await http.post(
    `/stores/me/embed-origins/${encodeURIComponent(id)}/verify`,
  );
  return embedOriginSchema.parse(data.data);
}

export async function removeStoreEmbedOrigin(id: string): Promise<void> {
  await http.delete(`/stores/me/embed-origins/${encodeURIComponent(id)}`);
}
