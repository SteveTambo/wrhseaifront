import { makeRequest } from "../makeRequest";
import {
  merchantCategorySchema,
  merchantProductSchema,
  merchantSubCategorySchema,
  parseList,
} from "./storeCatalogSchemas";
import { writeClient, withAccount } from "./storeApiClient";

export async function fetchMyProducts() {
  const { data } = await writeClient.get("/products/mine", withAccount);
  return parseList(data, merchantProductSchema);
}

export async function fetchSharedProducts() {
  const { data } = await writeClient.get("/products/shared", withAccount);
  return parseList(data, merchantProductSchema);
}

export async function fetchProductsSharedByMe() {
  const { data } = await writeClient.get("/products/shared-by-me", withAccount);
  return parseList(data, merchantProductSchema);
}

export async function shareProduct(productId, userId) {
  const { data } = await writeClient.post(
    `/products/${productId}/share`,
    { userId },
    withAccount,
  );
  return data.data;
}

export async function fetchProduct(id, config = {}) {
  const { data } = await makeRequest.get(`/products/${id}`, config);
  return data.data;
}

export async function createProduct(fields, idempotencyKey) {
  const { data } = await writeClient.post(
    "/products",
    { data: fields, idempotencyKey },
    withAccount,
  );
  return data.data;
}

export async function updateProduct(id, fields) {
  const { data } = await writeClient.put(
    `/products/${id}`,
    { data: fields },
    withAccount,
  );
  return data.data;
}

export async function deleteProduct(id) {
  await writeClient.delete(`/products/${id}`, withAccount);
}

export async function fetchMyCategories(tenantSlug) {
  const { data } = await makeRequest.get("/categories", {
    params: { tenantSlug, sort: "title:asc", pageSize: 100 },
  });
  return parseList(data.data, merchantCategorySchema);
}

export async function createCategory(fields, idempotencyKey) {
  const { data } = await writeClient.post(
    "/categories",
    { data: fields, idempotencyKey },
    withAccount,
  );
  return data.data;
}

export async function updateCategory(id, fields) {
  const { data } = await writeClient.put(
    `/categories/${id}`,
    { data: fields },
    withAccount,
  );
  return data.data;
}

export async function deleteCategory(id) {
  await writeClient.delete(`/categories/${id}`, withAccount);
}

export async function fetchMySubCategories(tenantSlug) {
  const { data } = await makeRequest.get("/sub-categories", {
    params: { tenantSlug, sort: "title:asc", pageSize: 100 },
  });
  return parseList(data.data, merchantSubCategorySchema);
}

export async function createSubCategory(fields, idempotencyKey) {
  const { data } = await writeClient.post(
    "/sub-categories",
    { data: fields, idempotencyKey },
    withAccount,
  );
  return data.data;
}

export async function deleteSubCategory(id) {
  await writeClient.delete(`/sub-categories/${id}`, withAccount);
}
