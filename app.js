const STATE = {
  games: [],
  activeCategory: "All",
  searchQuery: "",
  favorites: JSON.parse(localStorage.getItem("ninja_games_favs") || "[]"),
  currentGame: null,
};

// DOM Elements
const catalogView = document.getElementById("catalog-view");
const playerView = document.getElementById("player-view");
const gamesGrid = document.getElementById("games-grid");
const categoryPills = document.getElementById("category-pills");
const searchInput = document.getElementById("search-input");
const clearSearchBtn = document.getElementById("clear-search");
const emptyState = document.getElementById("empty-state");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const gameCountBadge = document.getElementById("game-count");
const randomBtn = document.getElementById("random-btn");
const homeLink = document.getElementById("home-link");

// Player Elements
const playerStage = document.getElementById("player-stage");
const playerTitle = document.getElementById("player-title");
const playerCategory = document.getElementById("player-category");
const playerFavBtn = document.getElementById("player-fav-btn");
const backBtn = document.getElementById("back-btn");
const reloadBtn = document.getElementById("reload-btn");
const fullscreenBtn = document.getElementById("fullscreen-btn");

async function init() {
  try {
    const response = await fetch("games.json");
    if (!response.ok) throw new Error("Could not load games.json");
    STATE.games = await response.json();
    renderCategories();
    renderGames();
  } catch (error) {
    console.error(error);
    gamesGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <p>Failed to load <code>games.json</code>. Make sure you are running this site on a local or web server (not directly via <code>file://</code>).</p>
      </div>
    `;
  }
}

function saveFavorites() {
  localStorage.setItem("ninja_games_favs", JSON.stringify(STATE.favorites));
}

function toggleFavorite(gameId) {
  if (STATE.favorites.includes(gameId)) {
    STATE.favorites = STATE.favorites.filter((id) => id !== gameId);
  } else {
    STATE.favorites.push(gameId);
  }
  saveFavorites();
  renderGames();
  updatePlayerFavButton();
}

function renderCategories() {
  const uniqueCategories = [
    "All",
    "Favorites",
    ...new Set(STATE.games.map((g) => g.category).filter(Boolean)),
  ];

  categoryPills.innerHTML = "";
  uniqueCategories.forEach((cat) => {
    const btn = document.createElement("button");
    btn.className = `pill ${STATE.activeCategory === cat ? "active" : ""}`;
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      STATE.activeCategory = cat;
      renderCategories();
      renderGames();
    });
    categoryPills.appendChild(btn);
  });
}

function getFilteredGames() {
  return STATE.games.filter((game) => {
    const matchesSearch = game.title
      .toLowerCase()
      .includes(STATE.searchQuery.toLowerCase());

    if (STATE.activeCategory === "Favorites") {
      return matchesSearch && STATE.favorites.includes(game.id);
    }

    const matchesCategory =
      STATE.activeCategory === "All" || game.category === STATE.activeCategory;

    return matchesSearch && matchesCategory;
  });
}

function renderGames() {
  const filtered = getFilteredGames();
  gameCountBadge.textContent = `${STATE.games.length} Games`;
  gamesGrid.innerHTML = "";

  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");

  filtered.forEach((game) => {
    const isFav = STATE.favorites.includes(game.id);
    const card = document.createElement("article");
    card.className = "game-card";

    const initials = game.title.slice(0, 2);
    const thumbContent = game.thumbnail
      ? `<img src="${game.thumbnail}" alt="${game.title}" loading="lazy" onerror="this.remove()" />
         <span class="thumb-fallback">${initials}</span>`
      : `<span class="thumb-fallback">${initials}</span>`;

    card.innerHTML = `
      <div class="card-thumb">
        ${thumbContent}
        ${game.badge ? `<span class="card-badge">${game.badge}</span>` : ""}
        <button class="fav-btn ${isFav ? "favorited" : ""}" aria-label="Favorite ${game.title}">
          ${isFav ? "★" : "☆"}
        </button>
        <div class="play-overlay">
          <div class="play-circle">&#9654;</div>
        </div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${game.title}</h3>
        <span class="tag">${game.category}</span>
      </div>
    `;

    // Favorite button click (prevent opening game)
    card.querySelector(".fav-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavorite(game.id);
    });

    // Open game in player
    card.addEventListener("click", () => openGame(game));
    gamesGrid.appendChild(card);
  });
}

function mountIframeFromGame(game) {
  playerStage.innerHTML = "";

  // Parse the <iframe> string stored in games.json
  const parser = new DOMParser();
  const doc = parser.parseFromString(game.iframe, "text/html");
  const iframeEl = doc.querySelector("iframe");

  if (!iframeEl) {
    playerStage.innerHTML =
      '<p style="padding:2rem;color:#94a3b8;">Invalid iframe code in games.json.</p>';
    return;
  }

  // Strip fixed dimensions so it scales responsively inside the player stage
  iframeEl.removeAttribute("width");
  iframeEl.removeAttribute("height");
  iframeEl.className = "game-iframe";
  iframeEl.setAttribute("allowfullscreen", "true");

  playerStage.appendChild(iframeEl);
}

function openGame(game) {
  STATE.currentGame = game;
  playerTitle.textContent = game.title;
  playerCategory.textContent = game.category;
  updatePlayerFavButton();
  mountIframeFromGame(game);

  catalogView.classList.add("hidden");
  playerView.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function closePlayer() {
  // Unload the iframe immediately so audio/loops stop
  playerStage.innerHTML = "";
  STATE.currentGame = null;
  playerView.classList.add("hidden");
  catalogView.classList.remove("hidden");
}

function updatePlayerFavButton() {
  if (!STATE.currentGame) return;
  const isFav = STATE.favorites.includes(STATE.currentGame.id);
  playerFavBtn.textContent = isFav ? "★ Favorited" : "☆ Favorite";
}

// Event Listeners
searchInput.addEventListener("input", (e) => {
  STATE.searchQuery = e.target.value.trim();
  clearSearchBtn.classList.toggle("hidden", !STATE.searchQuery);
  renderGames();
});

clearSearchBtn.addEventListener("click", () => {
  searchInput.value = "";
  STATE.searchQuery = "";
  clearSearchBtn.classList.add("hidden");
  renderGames();
});

resetFiltersBtn.addEventListener("click", () => {
  STATE.activeCategory = "All";
  STATE.searchQuery = "";
  searchInput.value = "";
  clearSearchBtn.classList.add("hidden");
  renderCategories();
  renderGames();
});

randomBtn.addEventListener("click", () => {
  if (STATE.games.length === 0) return;
  const randomGame = STATE.games[Math.floor(Math.random() * STATE.games.length)];
  openGame(randomGame);
});

homeLink.addEventListener("click", (e) => {
  e.preventDefault();
  closePlayer();
});

backBtn.addEventListener("click", closePlayer);

reloadBtn.addEventListener("click", () => {
  if (STATE.currentGame) mountIframeFromGame(STATE.currentGame);
});

playerFavBtn.addEventListener("click", () => {
  if (STATE.currentGame) toggleFavorite(STATE.currentGame.id);
});

fullscreenBtn.addEventListener("click", () => {
  if (!document.fullscreenElement) {
    playerStage.requestFullscreen().catch((err) => console.error(err));
  } else {
    document.exitFullscreen();
  }
});

// Press "/" to focus search
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && document.activeElement !== searchInput) {
    e.preventDefault();
    if (!playerView.classList.contains("hidden")) closePlayer();
    searchInput.focus();
  }
});

init();
