export const normalizeKey = (value: string) => value.trim().toLowerCase();

export function pathTokenizer(text: string): string[] {
  return text
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[\/\.\-_\s]+/)
    .map((t) => t.toLowerCase())
    .filter(Boolean);
}

export function tokenizeQuery(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

export function extractSnippet(content: string, query: string): {
  snippet: string;
  matchCount: number;
} {
  const terms = tokenizeQuery(query);
  if (!terms.length) return { snippet: "", matchCount: 0 };

  const lowerContent = content.toLowerCase();
  let firstIndex = -1;
  let matchCount = 0;

  for (const term of terms) {
    let pos = 0;
    while ((pos = lowerContent.indexOf(term, pos)) !== -1) {
      if (firstIndex === -1 || pos < firstIndex) firstIndex = pos;
      matchCount++;
      pos += term.length || 1;
    }
  }

  if (firstIndex === -1) return { snippet: "", matchCount: 0 };

  const start = Math.max(0, firstIndex - 80);
  const end = Math.min(content.length, firstIndex + 80);
  const snippet =
    (start > 0 ? "…" : "") +
    content.slice(start, end).replace(/\n/g, " ") +
    (end < content.length ? "…" : "");

  return { snippet, matchCount };
}

// Non-crypto, fast 53-bit hash.
// Adapted from public-domain cyrb53 reference implementations.
export function cyrb53(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed,
    h2 = 0x41c6ce57 ^ seed;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  // Convert to base36-ish string to keep JSON smaller than bigints.
  const combined = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return combined.toString(36);
}
