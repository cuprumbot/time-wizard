export type FormatId = "goat" | "edison" | "hat";

export type LegalityStatus =
  | "unlimited"
  | "semi-limited"
  | "limited"
  | "forbidden";

export interface FormatDefinition {
  id: FormatId;
  label: string;
  cutoffDate: string;
}

export const FORMATS: readonly FormatDefinition[] = [
  { id: "goat", label: "Goat", cutoffDate: "2005-08-04" },
  { id: "edison", label: "Edison", cutoffDate: "2010-04-25" },
  { id: "hat", label: "HAT", cutoffDate: "2014-07-13" },
] as const;
