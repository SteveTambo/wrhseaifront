import type {
  MerchantProduct,
  MerchantCategory,
  MerchantSubCategory,
} from "./storeCatalogSchemas";
import type { AxiosRequestConfig } from "axios";
import type {
  Identifier,
  ProductCreateInput,
  ProductUpdateInput,
  ProductPinInput,
  CategoryCreateInput,
  SubCategoryCreateInput,
} from "./requestTypes";
import { makeRequest } from "../makeRequest";
import {
  merchantCategorySchema,
  merchantProductSchema,
  merchantSubCategorySchema,
  parseList,
} from "./storeCatalogSchemas";
import { writeClient, withAccount } from "./storeApiClient";

interface ProductPageParams {
  pageSize?: number;
  cursor?: string | number;
  search?: string;
  status?: "draft" | "published";
}

export async function fetchMyProducts(params?: ProductPageParams) {
  const { data } = await writeClient.get(
    "/products/mine",
    params ? { ...withAccount, params } : withAccount,
  );
  return parseList(data, merchantProductSchema);
}

// Products the merchant archived (DELETE /products/:id), newest first.
export async function fetchArchivedProducts() {
  const { data } = await writeClient.get("/products/mine", {
    ...withAccount,
    params: { archived: "true" },
  });
  return parseList(data, merchantProductSchema);
}

export async function restoreProduct(id: Identifier) {
  await writeClient.post(`/products/${id}/restore`, {}, withAccount);
}

export async function fetchSharedProducts(params?: ProductPageParams) {
  const { data } = await writeClient.get(
    "/products/shared",
    params ? { ...withAccount, params } : withAccount,
  );
  return parseList(data, merchantProductSchema);
}

export async function fetchProductsSharedByMe(params?: ProductPageParams) {
  const { data } = await writeClient.get(
    "/products/shared-by-me",
    params ? { ...withAccount, params } : withAccount,
  );
  return parseList(data, merchantProductSchema);
}

export async function shareProduct(productId: Identifier, userId: string) {
  const { data } = await writeClient.post<{
    data: { id: string; productId: number; userId: string; username: string };
  }>(`/products/${productId}/share`, { userId }, withAccount);
  return data.data;
}

export async function unshareProduct(productId: Identifier, userId: string) {
  await writeClient.delete(
    `/products/${productId}/share/${encodeURIComponent(userId)}`,
    withAccount,
  );
}

export async function fetchProduct(
  id: Identifier,
  config: AxiosRequestConfig = {},
) {
  const { data } = await makeRequest.get<{ data: MerchantProduct }>(
    `/products/${id}`,
    config,
  );
  return merchantProductSchema.parse(data.data);
}

export async function createProduct(
  fields: ProductCreateInput,
  idempotencyKey?: string,
) {
  const { data } = await writeClient.post<{ data: MerchantProduct }>(
    "/products",
    { data: fields, idempotencyKey },
    withAccount,
  );
  return merchantProductSchema.parse(data.data);
}

export async function updateProduct(
  id: Identifier,
  fields: ProductUpdateInput,
) {
  const { data } = await writeClient.put<{ data: MerchantProduct }>(
    `/products/${id}`,
    { data: fields },
    withAccount,
  );
  return merchantProductSchema.parse(data.data);
}

export async function publishProductDraft(id: Identifier) {
  const { data } = await writeClient.post<{ data: MerchantProduct }>(
    `/products/${id}/publish`,
    {},
    withAccount,
  );
  return merchantProductSchema.parse(data.data);
}

export async function setProductPinned(id: Identifier, input: ProductPinInput) {
  const { data } = await writeClient.put<{ data: MerchantProduct }>(
    `/products/${id}/pin`,
    { data: input },
    withAccount,
  );
  return merchantProductSchema.parse(data.data);
}

export async function deleteProduct(id: Identifier) {
  await writeClient.delete(`/products/${id}`, withAccount);
}

// The signed-in merchant's own lists, whether or not the store is listed.
// The public /categories list only shows stores buyers can see.
export async function fetchMyCategories() {
  const { data } = await writeClient.get("/categories/mine", {
    ...withAccount,
    params: { sort: "title:asc", pageSize: 100 },
  });
  return parseList(data.data, merchantCategorySchema);
}

export async function createCategory(
  fields: CategoryCreateInput,
  idempotencyKey?: string,
) {
  const { data } = await writeClient.post<{ data: MerchantCategory }>(
    "/categories",
    { data: fields, idempotencyKey },
    withAccount,
  );
  return merchantCategorySchema.parse(data.data);
}

export async function updateCategory(
  id: Identifier,
  fields: Partial<CategoryCreateInput>,
) {
  const { data } = await writeClient.put<{ data: MerchantCategory }>(
    `/categories/${id}`,
    { data: fields },
    withAccount,
  );
  return merchantCategorySchema.parse(data.data);
}

export async function deleteCategory(id: Identifier) {
  await writeClient.delete(`/categories/${id}`, withAccount);
}

export async function fetchMySubCategories() {
  const { data } = await writeClient.get("/sub-categories/mine", {
    ...withAccount,
    params: { sort: "title:asc", pageSize: 100 },
  });
  return parseList(data.data, merchantSubCategorySchema);
}

export async function createSubCategory(
  fields: SubCategoryCreateInput,
  idempotencyKey?: string,
) {
  const { data } = await writeClient.post<{ data: MerchantSubCategory }>(
    "/sub-categories",
    { data: fields, idempotencyKey },
    withAccount,
  );
  return merchantSubCategorySchema.parse(data.data);
}

export async function deleteSubCategory(id: Identifier) {
  await writeClient.delete(`/sub-categories/${id}`, withAccount);
}
