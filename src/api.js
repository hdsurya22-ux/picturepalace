const API_KEY =
  import.meta.env.VITE_WATCHMODE_API_KEY ||
  "cT2256kEd4evNTt2Ve1gBcVCpcLuqWi44AEhFpP1";
const BASE_URL = "https://api.watchmode.com/v1";
const CACHE_KEY = "picture-palace-watchmode-cache-v2";
const CACHE_TTL_MS = 15 * 60 * 1000;
const TITLE_CACHE_KEY = "picture-palace-watchmode-title-cache-v2";
const TITLE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const DETAILS_CONCURRENCY = 4;
const LEGACY_CACHE_KEYS = [
  "picture-palace-watchmode-cache-v1",
  "picture-palace-watchmode-title-cache-v1",
];

const endpointMap = {
  "Top Movies": `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie&sort_by=popularity_desc&limit=12`,
  "Top Series": `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=tv_series&sort_by=popularity_desc&limit=12`,
  "Trending Action": `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie,tv_series&genres=7&sort_by=popularity_desc&limit=12`,
  "Popular Drama": `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie,tv_series&genres=9&sort_by=popularity_desc&limit=12`,
};

const getFallbackImage = (id) =>
  `https://picsum.photos/seed/picture-palace-${id}/600/900`;

const normalizeTitle = (item) => ({
  id: item.id,
  name: item.title,
  poster: item.poster || item.thumbnail || getFallbackImage(item.id),
  backdrop: item.backdrop || item.poster || getFallbackImage(item.id),
  summary: item.plot_overview || "No description available.",
  year: item.year || "",
  type: item.type || "title",
});

const readTitleCache = () => {
  try {
    const cache = localStorage.getItem(TITLE_CACHE_KEY);
    return cache ? JSON.parse(cache) : {};
  } catch {
    return {};
  }
};

const writeTitleCache = (cache) => {
  localStorage.setItem(TITLE_CACHE_KEY, JSON.stringify(cache));
};

const fetchTitleDetails = async (titleId, titleCache) => {
  const cachedEntry = titleCache[titleId];
  if (cachedEntry && Date.now() - cachedEntry.timestamp < TITLE_CACHE_TTL_MS) {
    return cachedEntry.data;
  }

  const response = await fetch(
    `${BASE_URL}/title/${titleId}/details/?apiKey=${API_KEY}`
  );
  if (!response.ok) {
    throw new Error(`details ${titleId} (${response.status})`);
  }

  const data = await response.json();
  titleCache[titleId] = { timestamp: Date.now(), data };
  return data;
};

const mapWithConcurrency = async (items, concurrency, mapper) => {
  const results = new Array(items.length);
  let index = 0;

  const worker = async () => {
    while (index < items.length) {
      const currentIndex = index;
      index += 1;
      results[currentIndex] = await mapper(items[currentIndex], currentIndex);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
  );

  return results;
};

export const fetchRows = async () => {
  LEGACY_CACHE_KEYS.forEach((key) => localStorage.removeItem(key));

  const cached = localStorage.getItem(CACHE_KEY);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (Date.now() - parsed.timestamp < CACHE_TTL_MS) {
        return parsed.rows;
      }
    } catch {
      // Ignore malformed cache and continue with network request.
    }
  }

  const titleCache = readTitleCache();
  const results = await Promise.allSettled(
    Object.entries(endpointMap).map(async ([label, url]) => {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`${label} (${response.status})`);
      }
      const data = await response.json();
      const items = await mapWithConcurrency(
        data.titles || [],
        DETAILS_CONCURRENCY,
        async (title) => {
          const base = normalizeTitle(title);
          try {
            const details = await fetchTitleDetails(base.id, titleCache);
            return {
              ...base,
              poster: details.poster || details.thumbnail || base.poster,
              backdrop: details.backdrop || details.poster || base.backdrop,
              summary: details.plot_overview || base.summary,
            };
          } catch {
            return base;
          }
        }
      );

      return { label, items };
    })
  );

  const successfulRows = results
    .filter((result) => result.status === "fulfilled")
    .map((result) => result.value);

  if (successfulRows.length === 0) {
    throw new Error("Watchmode requests were rate-limited or unavailable.");
  }

  writeTitleCache(titleCache);
  localStorage.setItem(
    CACHE_KEY,
    JSON.stringify({ timestamp: Date.now(), rows: successfulRows })
  );

  return successfulRows;
};
