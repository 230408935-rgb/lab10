import { request } from "./request.js";
export async function getStats() { return (await request("/api/stats")).data; }
