export function readRoute(hash) {
  const path = hash.replace(/^#\/?/, "") || "rooms";
  if (path === "dashboard/leases" || path.startsWith("dashboard/leases/"))
    return { page: "dashboard", section: "leases", requestId: path.split("/")[2] };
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
          "blocked",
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
