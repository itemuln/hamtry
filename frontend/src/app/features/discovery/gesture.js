export function direction(dx, width, elapsed) {
  return Math.abs(dx) >= Math.min(110, width * .26) ||
    (Math.abs(dx) > 36 && Math.abs(dx) / Math.max(elapsed, 1) > .65)
    ? Math.sign(dx) : 0;
}

