const paths = {
  pass: "M5 5l14 14M19 5L5 19",
  undo: "M9 4L3 10l6 6M3 10h11a6 6 0 0 1 0 12h-3",
  like: "M12 21 3 12C-3 4 7 0 12 7c5-7 15-3 9 5Z",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.4",
};
export const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
