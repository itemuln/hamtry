export const money = (value) =>
  new Intl.NumberFormat("mn-MN").format(value) + " ₮";
