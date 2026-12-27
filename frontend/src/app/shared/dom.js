import { required } from "@hamtry/library";

export const text = (root, selector, value) => {
  required(selector, root).textContent = value;
};
