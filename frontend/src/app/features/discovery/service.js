import { request } from "../../shared/http/client.js";

export async function greetListing(listingId) {
  const { data } = await request("/api/v1/chats/discovery", {
    method: "POST",
    body: { listingId },
  });
  return data;
}
