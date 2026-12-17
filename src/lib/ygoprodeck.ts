export interface ExternalCardLookupResult {
  found: boolean;
  name?: string;
  releaseDate?: string | null;
}

interface YgoProDeckCard {
  name: string;
  type?: string;
  card_sets?: Array<{ set_name: string }>;
  misc_info?: Array<{ tcg_date?: string; views?: number }>;
}

interface YgoProDeckCardSet {
  set_name: string;
  tcg_date?: string;
}

const MIN_TCG_DATE = "2002-03-08";
const SET_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

let setDateCache: { map: Map<string, string>; expiresAt: number } | null = null;

async function getSetDates(): Promise<Map<string, string>> {
  if (setDateCache && Date.now() < setDateCache.expiresAt) {
    return setDateCache.map;
  }

  try {
    const res = await fetch("https://db.ygoprodeck.com/api/v7/cardsets.php", {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return setDateCache?.map ?? new Map();
    const sets = (await res.json()) as YgoProDeckCardSet[];
    const map = new Map<string, string>();
    for (const set of sets) {
      if (set.tcg_date && set.tcg_date >= MIN_TCG_DATE) {
        map.set(set.set_name, set.tcg_date);
      }
    }
    setDateCache = { map, expiresAt: Date.now() + SET_CACHE_TTL_MS };
    return map;
  } catch {
    return setDateCache?.map ?? new Map();
  }
}

export function resolveEarliestTcgDate(
  card: YgoProDeckCard,
  setDates: Map<string, string>
): string | null {
  const dates: string[] = [];
  const miscDate = card.misc_info?.[0]?.tcg_date;
  if (miscDate && miscDate >= MIN_TCG_DATE) {
    dates.push(miscDate);
  }
  for (const cs of card.card_sets ?? []) {
    const d = setDates.get(cs.set_name);
    if (d) dates.push(d);
  }
  if (dates.length === 0) return null;
  dates.sort();
  return dates[0];
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function pickBestMatch(
  cards: YgoProDeckCard[],
  query: string
): YgoProDeckCard | null {
  const playable = cards.filter(
    (c) => c.type !== "Token" && c.type !== "Skill Card"
  );
  const pool = playable.length > 0 ? playable : cards;
  if (pool.length === 0) return null;

  const qLower = query.trim().toLowerCase();
  const qNorm = normalize(query);

  return (
    pool.find((c) => c.name.toLowerCase() === qLower) ??
    pool.find((c) => normalize(c.name) === qNorm) ??
    pool.find((c) => c.name.toLowerCase().startsWith(qLower)) ??
    [...pool].sort(
      (a, b) => (b.misc_info?.[0]?.views ?? 0) - (a.misc_info?.[0]?.views ?? 0)
    )[0]
  );
}

async function queryYgoProDeck(
  param: "name" | "fname",
  value: string
): Promise<YgoProDeckCard[] | null> {
  const url = `https://db.ygoprodeck.com/api/v7/cardinfo.php?${param}=${encodeURIComponent(
    value
  )}&misc=yes`;

  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (res.status === 400) return null;
  if (!res.ok) {
    throw new Error(`YGOPRODeck API error: ${res.status}`);
  }
  const payload = (await res.json()) as { data?: YgoProDeckCard[] };
  return payload.data ?? null;
}

export async function fetchCardFromYgoProDeck(
  query: string
): Promise<ExternalCardLookupResult> {
  const trimmed = query.trim();
  if (!trimmed) return { found: false };

  const setDatesPromise = getSetDates();
  let cards = await queryYgoProDeck("name", trimmed);
  if (!cards || cards.length === 0) {
    cards = await queryYgoProDeck("fname", trimmed);
  }
  if (!cards || cards.length === 0) {
    return { found: false };
  }

  const best = pickBestMatch(cards, trimmed);
  if (!best) return { found: false };

  const setDates = await setDatesPromise;
  return {
    found: true,
    name: best.name,
    releaseDate: resolveEarliestTcgDate(best, setDates),
  };
}
