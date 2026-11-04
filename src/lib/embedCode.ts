export function storeEmbedCode(publicSiteUrl: string, tenantSlug: string) {
  const src = new URL(
    `/embed/store/${encodeURIComponent(tenantSlug)}`,
    publicSiteUrl,
  ).href;
  return `<iframe src="${src}" title="WRHSE store" width="100%" height="720" loading="lazy" style="border:0;max-width:100%"></iframe>`;
}

export function productEmbedCode(
  publicSiteUrl: string,
  productId: string | number,
) {
  const src = new URL(
    `/embed/product/${encodeURIComponent(String(productId))}`,
    publicSiteUrl,
  ).href;
  return `<iframe src="${src}" title="WRHSE product" width="100%" height="560" loading="lazy" style="border:0;max-width:100%"></iframe>`;
}
