"use client";

import { useMemo, useRef, useState } from "react";
import type { FormatId, LegalityStatus } from "@/lib/formats";
import { evaluateCardLegality, type FormatLegality } from "@/lib/legality";

interface SearchEntry {
  id: number;
  name: string;
  status: "loading" | "ready" | "error";
  found: boolean;
  formats: FormatLegality[];
}

interface CardSearchProps {
  cards: [string, string][];
  banlists: Record<FormatId, [string, LegalityStatus][]>;
}

const MAX_SUGGESTIONS = 8;

export default function CardSearch({ cards, banlists }: CardSearchProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isOpen, setIsOpen] = useState(false);
  const [history, setHistory] = useState<SearchEntry[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const nextIdRef = useRef(1);

  const banlistMaps = useMemo<Record<FormatId, Map<string, LegalityStatus>>>(
    () => ({
      goat: new Map(banlists.goat),
      edison: new Map(banlists.edison),
      hat: new Map(banlists.hat),
    }),
    [banlists]
  );

  const cardsByLower = useMemo(() => {
    const map = new Map<string, [string, string]>();
    for (const card of cards) {
      map.set(card[0].toLowerCase(), card);
    }
    return map;
  }, [cards]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const prefixMatches: string[] = [];
    const substringMatches: string[] = [];

    for (const [name] of cards) {
      const lower = name.toLowerCase();
      if (lower.startsWith(q)) {
        prefixMatches.push(name);
      } else if (lower.includes(q)) {
        substringMatches.push(name);
      }
    }

    return [...prefixMatches, ...substringMatches].slice(0, MAX_SUGGESTIONS);
  }, [cards, query]);

  function shouldKeepOnNewSearch(entry: SearchEntry, targetLower: string) {
    if (entry.name.toLowerCase() === targetLower) return false;
    if (entry.status === "ready" && entry.formats.length === 0) return false;
    return true;
  }

  async function submitCard(rawName: string) {
    const trimmed = rawName.trim();
    if (!trimmed) return;

    setQuery("");
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();

    const localMatch = cardsByLower.get(trimmed.toLowerCase());
    const id = nextIdRef.current++;

    if (localMatch) {
      const [cardName, releaseDate] = localMatch;
      const targetLower = cardName.toLowerCase();
      const formats = evaluateCardLegality(cardName, releaseDate, banlistMaps);
      setHistory((prev) => [
        {
          id,
          name: cardName,
          status: "ready",
          found: true,
          formats,
        },
        ...prev.filter((entry) => shouldKeepOnNewSearch(entry, targetLower)),
      ]);
      return;
    }

    const trimmedLower = trimmed.toLowerCase();
    setHistory((prev) => [
      {
        id,
        name: trimmed,
        status: "loading",
        found: false,
        formats: [],
      },
      ...prev.filter((entry) => shouldKeepOnNewSearch(entry, trimmedLower)),
    ]);

    try {
      const res = await fetch(
        `/api/lookup?name=${encodeURIComponent(trimmed)}`
      );
      if (!res.ok) {
        throw new Error(`Lookup failed: ${res.status}`);
      }
      const data = (await res.json()) as {
        found: boolean;
        name?: string;
        formats?: FormatLegality[];
      };

      setHistory((prev) => {
        const resolvedName = data.found && data.name ? data.name : trimmed;
        const resolvedLower = resolvedName.toLowerCase();
        return prev
          .filter(
            (entry) =>
              entry.id === id || entry.name.toLowerCase() !== resolvedLower
          )
          .map((entry) =>
            entry.id === id
              ? {
                  ...entry,
                  status: "ready",
                  found: data.found,
                  name: resolvedName,
                  formats: data.formats ?? [],
                }
              : entry
          );
      });
    } catch {
      setHistory((prev) =>
        prev.map((entry) =>
          entry.id === id ? { ...entry, status: "error" } : entry
        )
      );
    }
  }

  function handleInputChange(value: string) {
    setQuery(value);
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    const hasMatches = cards.some(([name]) =>
      name.toLowerCase().includes(trimmed)
    );
    setIsOpen(hasMatches);
    setActiveIndex(hasMatches ? 0 : -1);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      if (suggestions.length === 0) return;
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) =>
        prev < 0 ? 0 : (prev + 1) % suggestions.length
      );
      return;
    }

    if (e.key === "ArrowUp") {
      if (suggestions.length === 0) return;
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
      return;
    }

    if (e.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      if (isOpen && activeIndex >= 0 && suggestions[activeIndex]) {
        void submitCard(suggestions[activeIndex]);
      } else {
        void submitCard(query);
      }
    }
  }

  const showDropdown = isOpen && suggestions.length > 0;

  return (
    <main className="container">
      <h1 className="title">Time Wizard Card Search</h1>

      <div className="search-wrap">
        <input
          ref={inputRef}
          type="text"
          className="search-input"
          placeholder="Search card name..."
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => setIsOpen(false)}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls="card-suggestions"
          aria-activedescendant={
            showDropdown && activeIndex >= 0
              ? `suggestion-${activeIndex}`
              : undefined
          }
        />

        {showDropdown && (
          <ul id="card-suggestions" role="listbox" className="suggestions">
            {suggestions.map((name, index) => (
              <li key={name} role="presentation">
                <button
                  id={`suggestion-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  className="suggestion-item"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    void submitCard(name);
                  }}
                >
                  {name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {history.length > 0 && (
        <ul className="results" aria-live="polite">
          {history.map((entry) => (
            <li key={entry.id} className="result-card">
              <div className="card-name">{entry.name}</div>

              {entry.status === "loading" && (
                <div className="notice">Checking...</div>
              )}

              {entry.status === "error" && (
                <div className="notice">Lookup failed</div>
              )}

              {entry.status === "ready" && !entry.found && (
                <div className="notice">Card not found</div>
              )}

              {entry.status === "ready" &&
                entry.found &&
                entry.formats.length === 0 && (
                  <div className="notice">Not legal in Goat, Edison, or HAT</div>
                )}

              {entry.status === "ready" && entry.formats.length > 0 && (
                <div className="panels">
                  {entry.formats.map((f) => (
                    <div
                      key={f.format}
                      className={`panel panel-${f.status} panel-col-${f.format}`}
                    >
                      <span className="panel-format">{f.label}</span>
                      <span>{f.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
