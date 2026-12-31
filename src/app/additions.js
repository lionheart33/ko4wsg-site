// ADDITIONS_SHELF_RENDER_V1
function renderAdditionsShelf(additions) {
  const grid = document.getElementById("additions-grid");
  if (!grid || !Array.isArray(additions)) return;
  grid.textContent = "";
  additions.forEach((item) => {
    if (!item || !item.label) return;
    const card = document.createElement("article");
    card.className = "addition-card";
    card.setAttribute("role", "listitem");

    const title = document.createElement("h3");
    title.textContent = String(item.label);

    const note = document.createElement("p");
    note.textContent = String(item.note || "Under Construction.");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Open";
    btn.setAttribute("aria-expanded", "false");

    const detail = document.createElement("p");
    detail.hidden = true;
    detail.textContent = "Local room notes are quiet here. Add entries in pack.json as the town grows.";

    btn.addEventListener("click", () => {
      const next = detail.hidden;
      detail.hidden = !next;
      btn.setAttribute("aria-expanded", String(next));
      btn.textContent = next ? "Close" : "Open";
    });

    card.append(title, note, btn, detail);
    grid.appendChild(card);
  });
}
