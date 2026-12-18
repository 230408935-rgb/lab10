import { request } from "./request.js";
export async function getAuthors() { return (await request("/api/authors")).data; }
export async function addAuthor(author) { return (await request("/api/authors", { method: "POST", body: JSON.stringify(author) })).data; }
export async function removeAuthor(id) { return (await request(`/api/authors/${id}`, { method: "DELETE" })).data; }
