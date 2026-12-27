export async function request(path, { body, ...options } = {}) {
  const json =
    body !== undefined &&
    !(body instanceof FormData) &&
    !(body instanceof Blob);
  let response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      ...options,
      headers: {
        "Accept-Language": "mn",
        ...(json && { "Content-Type": "application/json" }),
        ...options.headers,
      },
      body: json ? JSON.stringify(body) : body,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Холболт тасарлаа. Интернэтээ шалгаад дахин оролдоно уу.", {
      cause: error,
    });
  }
  if (response.status === 204) return null;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const code = result?.error?.code;
    const message =
      code === "VERIFICATION_UNAVAILABLE" ?
        "Баталгаажуулах үйлчилгээ түр ажиллахгүй байна. Дараа дахин оролдоно уу."
      : response.status === 429 ?
        "Хэт олон хүсэлт илгээлээ. Түр хүлээгээд дахин оролдоно уу."
      : response.status >= 500 || !result ?
        "Үйлчилгээ түр тасарлаа. Дахин оролдоно уу."
      : result.error?.message ||
        result.detail?.message ||
        result.message ||
        "Хүсэлт амжилтгүй боллоо. Дахин оролдоно уу.";
    throw Object.assign(new Error(message), {
      status: response.status,
      code,
      fields: result?.error?.fields,
      retryAfter:
        response.status === 429 ?
          Number(response.headers.get("Retry-After")) || undefined
        : undefined,
    });
  }
  return result;
}

import { createAccountCache } from './account-cache.js';
export const accountCache = createAccountCache(request);
