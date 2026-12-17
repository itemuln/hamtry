export const people = [];
export const meetings = [];
export const characterMarkup = (id) =>
  `<span class="dashboard-character" data-person="${id}" aria-hidden="true">${people.find((person) => person.id === id).initial}</span>`;

export function viewingsMarkup() {
  return `<section class="dashboard-panel dashboard-viewings" id="dashboard-viewings" aria-labelledby="dashboard-viewings-title"><div class="dashboard-panel-heading"><h2 id="dashboard-viewings-title" tabindex="-1">Удахгүй болох уулзалт</h2><a href="#calendar">Хуанли харах</a></div><div class="dashboard-viewings-empty" role="status"><span aria-hidden="true">▦</span><strong>Уулзалт товлоогүй байна</strong><p>Зөвшөөрсөн уулзалтууд энд харагдана.</p></div></section>`;
}
