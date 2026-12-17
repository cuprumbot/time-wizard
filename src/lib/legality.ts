import { FORMATS, type FormatId, type LegalityStatus } from "./formats.ts";

export interface FormatLegality {
  format: FormatId;
  label: string;
  status: LegalityStatus;
}

export function evaluateCardLegality(
  cardName: string,
  releaseDate: string | null,
  banlists: Record<FormatId, Map<string, LegalityStatus>>
): FormatLegality[] {
  const key = cardName.trim().toLowerCase();
  const results: FormatLegality[] = [];

  for (const format of FORMATS) {
    const banStatus = banlists[format.id].get(key);
    const existsInFormat =
      releaseDate !== null
        ? releaseDate <= format.cutoffDate
        : banStatus !== undefined;

    if (!existsInFormat) continue;

    results.push({
      format: format.id,
      label: format.label,
      status: banStatus ?? "unlimited",
    });
  }

  return results;
}
