import { request } from "./request.js";

export function getBooks(filters = {}, signal) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) params.set(key, String(value));
  });
  const query = params.toString();
  return request(`/api/books${query ? `?${query}` : ""}`, { signal });
}
export async function getBook(id) { return (await request(`/api/books/${id}`)).data; }
export async function addBook(book) { return (await request("/api/books", { method: "POST", body: JSON.stringify(book) })).data; }
export async function replaceBook(id, book) { return (await request(`/api/books/${id}`, { method: "PUT", body: JSON.stringify(book) })).data; }
export async function patchBook(id, changes) { return (await request(`/api/books/${id}`, { method: "PATCH", body: JSON.stringify(changes) })).data; }
export async function removeBook(id) { return (await request(`/api/books/${id}`, { method: "DELETE" })).data; }
