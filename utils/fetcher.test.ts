import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchAndExtract } from './fetcher.js';

function mockFetch(body: string, options?: { ok?: boolean; delay?: number }) {
  const ok = options?.ok ?? true;
  const delay = options?.delay ?? 0;

  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => {
    if (delay > 0) {
      return new Promise((_, reject) => {
        setTimeout(() => reject(new DOMException('Aborted', 'AbortError')), delay);
      });
    }
    return Promise.resolve({
      ok,
      text: () => Promise.resolve(body),
    });
  }));
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('fetchAndExtract', () => {
  it('extracts text from article element', async () => {
    mockFetch('<html><body><article><p>Hello world</p></article></body></html>');
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('Hello world');
  });

  it('extracts text from main when no article exists', async () => {
    mockFetch('<html><body><main><p>Main content here</p></main></body></html>');
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('Main content here');
  });

  it('falls back to body when no article or main', async () => {
    mockFetch('<html><body><div><p>Body text</p></div></body></html>');
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('Body text');
  });

  it('removes script and style elements', async () => {
    mockFetch(`
      <html><body>
        <script>alert("bad")</script>
        <style>.x { color: red }</style>
        <p>Clean text</p>
      </body></html>
    `);
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('Clean text');
    expect(result).not.toContain('alert');
    expect(result).not.toContain('color');
  });

  it('removes nav, footer, header, aside elements', async () => {
    mockFetch(`
      <html><body>
        <header>Site header</header>
        <nav>Menu items</nav>
        <article><p>Article content</p></article>
        <aside>Sidebar</aside>
        <footer>Footer stuff</footer>
      </body></html>
    `);
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('Article content');
    expect(result).not.toContain('Site header');
    expect(result).not.toContain('Menu items');
    expect(result).not.toContain('Sidebar');
    expect(result).not.toContain('Footer stuff');
  });

  it('normalizes whitespace', async () => {
    mockFetch('<html><body><p>  lots   of    spaces  </p></body></html>');
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('lots of spaces');
  });

  it('returns empty string on non-ok response', async () => {
    mockFetch('Not Found', { ok: false });
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('');
  });

  it('returns empty string on network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('');
  });

  it('returns empty string on timeout (aborted fetch)', async () => {
    // Simulate a fetch that hangs and gets aborted
    vi.stubGlobal('fetch', vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }
      });
    }));
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('');
  }, 10000);

  it('prefers article over main and body', async () => {
    mockFetch(`
      <html><body>
        <main><p>Main text</p></main>
        <article><p>Article text</p></article>
      </body></html>
    `);
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('Article text');
  });

  it('handles empty HTML body', async () => {
    mockFetch('<html><body></body></html>');
    const result = await fetchAndExtract('https://example.com');
    expect(result).toBe('');
  });
});
