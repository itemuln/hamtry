export const profileIcon = (path) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
export const profileIcons = {
  pencil: '<path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15Z"/>',
  camera:
    '<path d="M8 5 10 2h4l2 3h4a2 2 0 0 1 2 2v12H2V7a2 2 0 0 1 2-2Z"/><circle cx="12" cy="12" r="4"/>',
  birthday:
    '<path d="M18 8c0 4-6 8-6 8S6 12 6 8a6 6 0 1 1 12 0ZM12 16l-2 3h4l-2-3v6"/>',
  work: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12c6 3 12 3 18 0M12 11v5"/>',
  school: '<path d="m2 8 10-5 10 5-10 5L2 8Zm4 2v8l6 3 6-3v-8m4-2v9"/>',
  music:
    '<path d="M9 17V4l12-2v13M9 8l12-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="18" cy="16" rx="3" ry="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
  language:
    '<rect x="2" y="3" width="20" height="16" rx="3"/><path d="m6 19-2 3m8-16v10M7 11h10"/><circle cx="12" cy="11" r="5"/>',
  globe:
    '<circle cx="12" cy="10" r="8"/><ellipse cx="12" cy="10" rx="4" ry="8"/><path d="M4 10h16m-8 8v4m-5 0h10"/>',
  pets: '<ellipse cx="12" cy="16" rx="5" ry="4"/><ellipse cx="4" cy="10" rx="2" ry="3"/><ellipse cx="9" cy="5" rx="2" ry="3"/><ellipse cx="16" cy="5" rx="2" ry="3"/><ellipse cx="21" cy="10" rx="2" ry="3"/>',
  wand: '<path d="m4 20 11-11 3 3L7 23l-3-3ZM17 2v3m4 1-2 2m4 3h-3M6 6V2M4 4h4"/>',
  bulb: '<path d="M9 18h6m-6 3h6m-6-6c-6-5-3-12 3-12s9 7 3 12v3H9v-3Zm3-5v8"/>',
  book: '<path d="M12 5C8 2 3 3 2 4v16c4-2 7-1 10 1 3-2 6-3 10-1V4c-1-1-6-2-10 1Zm0 0v16"/>',
  food: '<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 2-4 6-4 10h4m0-10v18"/>',
  coffee: '<path d="M4 5h13v9a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM17 7h2a3 3 0 0 1 0 6h-2M2 22h18"/>',
  shopping: '<path d="M4 7h16l1 14H3L4 7Zm4 0V6a4 4 0 0 1 8 0v1"/>',
  leaf: '<path d="M20 3C7 3 4 8 4 14a6 6 0 0 0 6 6c6 0 10-5 10-17ZM4 21l12-12"/>',
  walking: '<circle cx="13" cy="4" r="2"/><path d="m10 22 2-7-3-4 3-5 4 5 4 2M12 15l4 7M9 10l-5 4"/>',
  movies: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16m10-16v16M3 9h4m-4 6h4m10-6h4m-4 6h4"/>',
  museum: '<path d="m3 8 9-5 9 5H3Zm2 2v8m5-8v8m4-8v8m5-8v8M3 21h18"/>',
  cooking: '<path d="M4 12h16v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-6Zm-1-3h18M9 9V7h6v2M2 15h2m16 0h2"/>',
  fitness: '<path d="M3 8v8m4-11v14m10-14v14m4-11v8M7 12h10"/>',
  heart:
    '<path d="M20 4c-4-3-8 1-8 3 0-2-4-6-8-3-5 4 0 10 8 17 8-7 13-13 8-17Z"/>',
};
// Өөрийн тухай сонголтоор бөглөх талбарууд.
export const profileHighlights = [
  ["decade", "Төрсөн арван жил", "Жишээ: 2000-аад он", "birthday"],
  ["dreamPlace", "Очихыг хүсдэг газар", "Хот, улс эсвэл газар", "globe"],
  ["occupation", "Ажил, мэргэжил", "Ажил, мэргэжлээ нэмэх", "work"],
  ["pets", "Тэжээвэр амьтан", "Тэжээвэр амьтныхаа тухай", "pets"],
  ["school", "Суралцсан сургууль", "Сургууль, мэргэжил", "school"],
  ["skill", "Миний өвөрмөц чадвар", "Ямар чадвартай вэ?", "wand"],
  ["favoriteSong", "Миний дуртай дуу", "Дуу эсвэл уран бүтээлч", "music"],
  [
    "funFact",
    "Миний тухай сонирхолтой зүйл",
    "Өөрийн тухай нэг сонирхолтой зүйл",
    "bulb",
  ],
  ["timeSpent", "Чөлөөт цагаараа", "Юу хийж цаг өнгөрөөдөг вэ?", "clock"],
  [
    "bookTitle",
    "Миний амьдрал ном байсан бол",
    "Номынхоо нэрийг өгвөл…",
    "book",
  ],
  ["languages", "Миний ярьдаг хэл", "Жишээ: Монгол, англи", "language"],
  ["passion", "Миний дуртай зүйл", "Юунд хамгийн дуртай вэ?", "heart"],
  ["city", "Миний амьдардаг газар", "Хот эсвэл дүүрэг", "globe"],
];
export const profileInterests = [
  ["food", "food", "Хоолны соёл"],
  ["outdoors", "leaf", "Байгальд аялах"],
  ["coffee", "coffee", "Кофе"],
  ["shopping", "shopping", "Дэлгүүр хэсэх"],
  ["music", "music", "Амьд хөгжим"],
  ["photography", "camera", "Гэрэл зураг"],
  ["walking", "walking", "Алхах"],
  ["movies", "movies", "Кино"],
  ["museums", "museum", "Музей"],
  ["culture", "globe", "Соёл, уламжлал"],
  ["cooking", "cooking", "Хоол хийх"],
  ["reading", "book", "Ном унших"],
  ["architecture", "museum", "Архитектур"],
  ["history", "clock", "Түүх"],
  ["animals", "pets", "Амьтад"],
  ["fitness", "fitness", "Дасгал хөдөлгөөн"],
];
export const emptyProfileDetails = () => ({
  values: {},
  interests: [],
  photo: "",
});
