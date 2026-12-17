import fs from "node:fs";
import path from "node:path";
import { FORMATS, type FormatId, type LegalityStatus } from "./formats.ts";

export interface LocalCardRecord {
  name: string;
  releaseDate: string;
}

export interface LoadedFormatData {
  banlists: Record<FormatId, Map<string, LegalityStatus>>;
  cardsByLowerName: Map<string, LocalCardRecord>;
  cards: LocalCardRecord[];
}

const VALID_STATUSES = new Set<LegalityStatus>([
  "unlimited",
  "semi-limited",
  "limited",
  "forbidden",
]);

export function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

function readCsvRows(fullPath: string): string[][] {
  const content = fs.readFileSync(fullPath, "utf8");
  return parseCsv(content).slice(1);
}

let cachedData: LoadedFormatData | null = null;

export function loadFormatData(): LoadedFormatData {
  if (cachedData) return cachedData;

  const banlists: Record<FormatId, Map<string, LegalityStatus>> = {
    goat: new Map(),
    edison: new Map(),
    hat: new Map(),
  };

  for (const format of FORMATS) {
    const banPath = path.join(
      process.cwd(),
      "data",
      "banlists",
      `${format.id}.csv`
    );
    for (const [cardName, statusRaw] of readCsvRows(banPath)) {
      const name = cardName?.trim();
      const status = statusRaw?.trim().toLowerCase() as LegalityStatus;
      if (name && VALID_STATUSES.has(status)) {
        banlists[format.id].set(name.toLowerCase(), status);
      }
    }
  }

  const cardsByLowerName = new Map<string, LocalCardRecord>();
  const cards: LocalCardRecord[] = [];
  const cardsPath = path.join(process.cwd(), "data", "cards.csv");

  for (const [cardName, releaseDateRaw] of readCsvRows(cardsPath)) {
    const name = cardName?.trim();
    const releaseDate = releaseDateRaw?.trim();
    if (!name || !releaseDate) continue;

    const record = { name, releaseDate };
    cards.push(record);
    cardsByLowerName.set(name.toLowerCase(), record);
  }

  cachedData = { banlists, cardsByLowerName, cards };
  return cachedData;
}
