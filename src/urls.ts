// Shared text from Instagram, TikTok, etc. often wraps the link in a sentence
// ("Check out this reel! https://..."), so pull out every http(s) URL.

const URL_RE = /https?:\/\/[^\s<>"'`]+/gi;
const TRAILING_PUNCT = /[)\].,;:!?'"»]+$/;

export function extractUrls(text: string | null | undefined): string[] {
  if (!text) return [];
  const found = text.match(URL_RE) ?? [];
  const cleaned = found
    .map((u) => u.replace(TRAILING_PUNCT, ''))
    .filter((u) => {
      try {
        const p = new URL(u);
        return p.protocol === 'http:' || p.protocol === 'https:';
      } catch {
        return false;
      }
    });
  return Array.from(new Set(cleaned));
}

/** Normalise a server address the user typed: add a scheme, drop trailing slashes. */
export function normaliseServerUrl(input: string): string {
  let s = input.trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  return s.replace(/\/+$/, '');
}
