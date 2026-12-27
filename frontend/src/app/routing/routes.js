export function readRoute(hash) {
  const path = hash.replace(/^#\/?/, "") || "rooms";
  if (path === "dashboard/documents" || path === "dashboard/chat")
    return { page: "dashboard", section: path.split("/")[1] };
  if (path.startsWith("listing/")) return { page: "detail", id: path.slice(8) };
  return {
    page:
      (
        [
          "map",
          "list",
          "rooms",
          "roommates",
          "discover",
          "saved",
          "profile",
          "security",
          "calendar",
          "notifications",
          "escrow",
          "chat",
          "dashboard",
        ].includes(path)
      ) ?
        path
      : "rooms",
  };
}
