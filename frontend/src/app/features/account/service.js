import { request } from "../../shared/http/client.js";

export const currentUser = async (signal) => {
  try {
    return (await request("/api/v1/me", { signal })).data;
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
};
