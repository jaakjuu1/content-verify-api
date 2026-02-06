import { load } from 'cheerio';

/**
 * Fetches a URL and extracts the main text content from the HTML.
 * Returns empty string on failure.
 */
export async function fetchAndExtract(url: string): Promise<string> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'content-verify-bot/1.0' },
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return '';
    }

    const html = await response.text();
    const $ = load(html);

    // Remove non-content elements
    $('script, style, nav, footer, header, aside, iframe, noscript').remove();

    // Extract text from the most specific content container available
    const content = $('article').text() || $('main').text() || $('body').text();

    // Normalize whitespace
    return content.replace(/\s+/g, ' ').trim();
  } catch {
    return '';
  }
}
