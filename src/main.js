const STORAGE_KEY = "vault-ui-config";
const app = document.querySelector("#app");

const state = {
  config: loadConfig(),
  notes: [],
  search: "",
  loading: false,
  error: "",
  saving: false
};

const styles = `
  :root {
    color-scheme: light;
    font-family: ui-sans-serif, system-ui, sans-serif;
    background: #faf8f4;
    color: #161412;
  }

  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    background:
      radial-gradient(circle at top, rgba(210, 198, 183, 0.3), transparent 35%),
      #faf8f4;
  }

  button,
  input {
    font: inherit;
  }

  .shell {
    max-width: 880px;
    margin: 0 auto;
    padding: 32px 20px 64px;
  }

  .card {
    background: rgba(255, 255, 255, 0.75);
    border: 1px solid #ddd3c7;
    border-radius: 18px;
    box-shadow: 0 18px 40px rgba(76, 62, 45, 0.08);
    backdrop-filter: blur(12px);
  }

  .config,
  .notes {
    padding: 20px;
  }

  .hero {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    align-items: flex-start;
    margin-bottom: 20px;
  }

  .hero h1,
  .config h1 {
    margin: 0 0 8px;
    font-size: clamp(2rem, 6vw, 3.5rem);
    line-height: 0.95;
    letter-spacing: -0.06em;
  }

  .hero p,
  .config p,
  .meta,
  .empty,
  .error {
    margin: 0;
    color: #665e55;
  }

  .config {
    max-width: 680px;
    margin: 48px auto;
  }

  .field,
  .toolbar {
    display: grid;
    gap: 8px;
  }

  .field {
    margin-top: 16px;
  }

  label {
    font-size: 0.9rem;
    color: #4a433c;
  }

  input {
    width: 100%;
    border: 1px solid #cfc4b6;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.92);
    padding: 12px 14px;
    color: inherit;
  }

  input:focus {
    outline: 2px solid #8b7558;
    outline-offset: 2px;
  }

  .actions,
  .toolbar {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
  }

  .actions {
    margin-top: 20px;
  }

  button {
    border: 0;
    border-radius: 999px;
    padding: 10px 16px;
    background: #1d1a17;
    color: #f8f3eb;
    cursor: pointer;
  }

  button.secondary {
    background: #e8e0d5;
    color: #2b2520;
  }

  button:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .toolbar {
    margin-bottom: 20px;
    justify-content: space-between;
  }

  .search {
    flex: 1 1 280px;
  }

  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 12px;
  }

  .note {
    padding: 16px;
    border: 1px solid #e4d8ca;
    border-radius: 14px;
    background: rgba(255, 252, 247, 0.88);
  }

  .note h2 {
    margin: 0 0 6px;
    font-size: 1rem;
    line-height: 1.3;
    word-break: break-word;
  }

  .note p {
    margin: 8px 0 0;
    color: #4d463f;
    line-height: 1.45;
  }

  .meta {
    font-size: 0.85rem;
  }

  .tags {
    margin-top: 10px;
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .tag {
    padding: 4px 8px;
    border-radius: 999px;
    background: #efe7dc;
    color: #5e5346;
    font-size: 0.8rem;
  }

  .error {
    margin-top: 16px;
    color: #9f2d1d;
  }

  .empty {
    padding: 12px 4px 0;
  }

  @media (max-width: 640px) {
    .shell {
      padding: 20px 14px 40px;
    }

    .hero,
    .toolbar {
      flex-direction: column;
      align-items: stretch;
    }
  }
`;

document.head.insertAdjacentHTML("beforeend", `<style>${styles}</style>`);

render();
if (state.config) {
  loadNotes();
}

function loadConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    if (!parsed.origin || !parsed.token) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

function saveConfig(event) {
  event.preventDefault();

  const form = new FormData(event.currentTarget);
  const origin = String(form.get("origin") || "").trim().replace(/\/+$/, "");
  const token = String(form.get("token") || "").trim();

  if (!origin || !token) {
    state.error = "Vault URL and token are required.";
    render();
    return;
  }

  state.config = { origin, token };
  state.error = "";
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.config));
  render();
  loadNotes();
}

function clearConfig() {
  localStorage.removeItem(STORAGE_KEY);
  state.config = null;
  state.notes = [];
  state.search = "";
  state.loading = false;
  state.error = "";
  render();
}

function onSearchInput(event) {
  state.search = event.target.value;
}

function onSearchSubmit(event) {
  event.preventDefault();
  loadNotes();
}

async function loadNotes() {
  if (!state.config) {
    return;
  }

  state.loading = true;
  state.error = "";
  render();

  try {
    const url = new URL(`${state.config.origin}/api/notes`);
    url.searchParams.set("limit", "50");
    url.searchParams.set("sort", "desc");

    if (state.search.trim()) {
      url.searchParams.set("search", state.search.trim());
    }

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${state.config.token}`
      }
    });

    if (!response.ok) {
      throw new Error(`Request failed with ${response.status}.`);
    }

    const notes = await response.json();
    state.notes = Array.isArray(notes) ? notes : [];
  } catch (error) {
    state.notes = [];
    state.error =
      error instanceof Error ? error.message : "Failed to load notes.";
  } finally {
    state.loading = false;
    render();
  }
}

function formatDate(value) {
  if (!value) {
    return "No date";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "No date";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"]/g, (char) => {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;"
    }[char];
  });
}

function render() {
  if (!state.config) {
    app.innerHTML = `
      <main class="shell">
        <section class="card config">
          <h1>Vault UI</h1>
          <p>Paste your vault URL and bearer token. They stay in this browser's local storage.</p>
          <form id="config-form">
            <div class="field">
              <label for="origin">Vault URL</label>
              <input
                id="origin"
                name="origin"
                placeholder="https://your-hub.example.com/vault/default"
                autocomplete="url"
              />
            </div>
            <div class="field">
              <label for="token">Token</label>
              <input
                id="token"
                name="token"
                placeholder="Paste vault:write token"
                autocomplete="off"
              />
            </div>
            <div class="actions">
              <button type="submit">Save</button>
            </div>
            ${state.error ? `<p class="error">${escapeHtml(state.error)}</p>` : ""}
          </form>
        </section>
      </main>
    `;

    document
      .querySelector("#config-form")
      .addEventListener("submit", saveConfig);
    return;
  }

  app.innerHTML = `
    <main class="shell">
      <section class="hero">
        <div>
          <h1>Notes</h1>
          <p>Minimal recent list for your vault.</p>
        </div>
        <div class="actions">
          <button type="button" class="secondary" id="reset-config">Change config</button>
        </div>
      </section>

      <section class="card notes">
        <form class="toolbar" id="search-form">
          <input
            class="search"
            name="search"
            value="${escapeHtml(state.search)}"
            placeholder="Search notes"
          />
          <div class="actions">
            <button type="submit">${state.loading ? "Loading..." : "Search"}</button>
            <button type="button" class="secondary" id="refresh-notes">Refresh</button>
          </div>
        </form>

        ${
          state.error
            ? `<p class="error">${escapeHtml(state.error)}</p>`
            : ""
        }

        ${
          !state.loading && state.notes.length === 0
            ? `<p class="empty">No notes found.</p>`
            : ""
        }

        <ul class="list">
          ${state.notes
            .map((note) => {
              const tags = Array.isArray(note.tags) ? note.tags : [];
              return `
                <li class="note">
                  <h2>${escapeHtml(note.path || note.id || "Untitled")}</h2>
                  <div class="meta">${escapeHtml(formatDate(note.updated_at || note.updatedAt || note.created_at || note.createdAt))}</div>
                  ${
                    note.preview
                      ? `<p>${escapeHtml(note.preview)}</p>`
                      : ""
                  }
                  ${
                    tags.length
                      ? `<div class="tags">${tags
                          .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
                          .join("")}</div>`
                      : ""
                  }
                </li>
              `;
            })
            .join("")}
        </ul>
      </section>
    </main>
  `;

  document
    .querySelector("#reset-config")
    .addEventListener("click", clearConfig);
  document
    .querySelector("#refresh-notes")
    .addEventListener("click", loadNotes);
  document
    .querySelector("#search-form")
    .addEventListener("submit", onSearchSubmit);
  document
    .querySelector('input[name="search"]')
    .addEventListener("input", onSearchInput);
}
