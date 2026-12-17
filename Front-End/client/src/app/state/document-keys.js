const tokenPattern = /\{([A-Za-z_][A-Za-z0-9_.]*)\}/g;

export function placeholderText(key) {
  const name = key.trim();
  return (
      /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*$/.test(name) &&
        name.length <= 80
    ) ?
      `{${name}}`
    : null;
}

export function keysInText(text) {
  return [...text.matchAll(tokenPattern)]
    .map((match) => match[1])
    .filter((key) => placeholderText(key));
}

export function fillTextSegments(segments, values) {
  const result = [...segments],
    text = segments.join("");
  const matches = [...text.matchAll(tokenPattern)].filter(
    (match) =>
      placeholderText(match[1]) &&
      Object.hasOwn(values, match[1]) &&
      values[match[1]] !== "",
  );
  for (const match of matches.reverse()) {
    const start = match.index,
      end = start + match[0].length;
    let offset = 0,
      first = -1,
      last = -1,
      firstOffset = 0,
      lastOffset = 0;
    for (let index = 0; index < result.length; index++) {
      const next = offset + result[index].length;
      if (first < 0 && start < next) {
        first = index;
        firstOffset = start - offset;
      }
      if (first >= 0 && end <= next) {
        last = index;
        lastOffset = end - offset;
        break;
      }
      offset = next;
    }
    if (first < 0 || last < 0) continue;
    const before = result[first].slice(0, firstOffset),
      after = result[last].slice(lastOffset);
    result[first] =
      before + String(values[match[1]]) + (first === last ? after : "");
    if (first !== last) {
      for (let index = first + 1; index < last; index++) result[index] = "";
      result[last] = after;
    }
  }
  return result;
}
