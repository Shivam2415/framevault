const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const resultsContainer = document.getElementById("results");
const emptyState = document.getElementById("empty-state");
const loadingState = document.getElementById("loading-state");
const errorState = document.getElementById("error-state");
const statusMessage = document.getElementById("status-message");
const topicChips = document.querySelectorAll(".topic-chip");

function buildCommonsUrl(encodedQuery) {
  // Part 4 optimization: request a 400px thumbnail (thumburl) and cap results at 12
  // instead of downloading multi-megabyte full-resolution originals per card.
  return (
    "https://commons.wikimedia.org/w/api.php?" +
    "action=query&format=json&origin=*&generator=search&gsrnamespace=6" +
    `&gsrsearch=${encodedQuery}&gsrlimit=12&prop=imageinfo&iiprop=url|thumburl|mime&iiurlwidth=400`
  );
}

function getImageUrl(info) {
  // Prefer the resized thumbnail for faster grid rendering, falling back to full url.
  return info.thumburl || info.url;
}

function cleanTitle(rawTitle) {
  return rawTitle
    .replace(/^File:/i, "")
    .replace(/\.[^/.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

function isImageMime(mime) {
  return typeof mime === "string" && mime.startsWith("image/") && mime !== "image/svg+xml";
}

function showLoading() {
  resultsContainer.innerHTML = "";
  statusMessage.textContent = "";
  emptyState.hidden = true;
  errorState.hidden = true;
  loadingState.hidden = false;
}

function showError(message = "Something went wrong. Please try again.") {
  resultsContainer.innerHTML = "";
  statusMessage.textContent = "";
  emptyState.hidden = true;
  errorState.textContent = message;
  errorState.hidden = false;
}

function renderCards(items, query) {
  resultsContainer.innerHTML = "";
  errorState.hidden = true;

  if (items.length === 0) {
    statusMessage.textContent = "";
    emptyState.textContent = `No results for "${query}". Try another search.`;
    emptyState.hidden = false;
    return;
  }

  emptyState.hidden = true;
  statusMessage.textContent = `Showing ${items.length} results for "${query}".`;

  for (const item of items) {
    const info = item.imageinfo && item.imageinfo[0];
    const imageUrl = info && getImageUrl(info);
    if (!imageUrl || !isImageMime(info.mime)) {
      continue;
    }

    const card = document.createElement("article");
    card.className = "result-card";

    const titleText = cleanTitle(item.title || "Untitled image");

    const img = document.createElement("img");
    img.src = imageUrl;
    img.alt = titleText;
    img.loading = "lazy";

    const caption = document.createElement("p");
    caption.className = "result-caption";
    caption.textContent = titleText;

    card.appendChild(img);
    card.appendChild(caption);
    resultsContainer.appendChild(card);
  }
}

async function runSearch(rawQuery) {
  const query = rawQuery.trim();
  if (!query) {
    return;
  }

  showLoading();

  try {
    const encodedQuery = encodeURIComponent(query);
    const url = buildCommonsUrl(encodedQuery);

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const pages = data.query && data.query.pages ? Object.values(data.query.pages) : [];
    const imageItems = pages.filter((page) => {
      const info = page.imageinfo && page.imageinfo[0];
      return info && getImageUrl(info) && isImageMime(info.mime);
    });

    renderCards(imageItems, query);
  } catch (_error) {
    showError("Something went wrong. Please try again.");
  } finally {
    loadingState.hidden = true;
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  runSearch(searchInput.value);
});

for (const chip of topicChips) {
  chip.addEventListener("click", () => {
    const topic = chip.textContent.trim();
    searchInput.value = topic;
    runSearch(topic);
  });
}