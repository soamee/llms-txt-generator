'use strict';

const http = require('http');
const https = require('https');
const { URL } = require('url');

/**
 * Fetch a URL and return the response body as a string.
 */
function fetch(targetUrl, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) {
      return reject(new Error(`Too many redirects for ${targetUrl}`));
    }

    const parsedUrl = new URL(targetUrl);
    const client = parsedUrl.protocol === 'https:' ? https : http;

    const req = client.get(
      targetUrl,
      {
        headers: {
          'User-Agent': 'llms-txt-generator/1.0 (https://github.com/soamee/llms-txt-generator)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        timeout: 15000,
      },
      (res) => {
        // Follow redirects
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          const redirectUrl = new URL(res.headers.location, targetUrl).href;
          return resolve(fetch(redirectUrl, redirectCount + 1));
        }

        if (res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${targetUrl}`));
        }

        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        res.on('error', reject);
      }
    );

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${targetUrl}`));
    });
  });
}

/**
 * Parse robots.txt and return disallowed paths for our user agent.
 */
function parseRobotsTxt(robotsTxt) {
  const disallowed = [];
  let applies = false;

  for (const rawLine of robotsTxt.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const [directive, ...valueParts] = line.split(':');
    const key = directive.trim().toLowerCase();
    const value = valueParts.join(':').trim();

    if (key === 'user-agent') {
      applies = value === '*' || value.toLowerCase().includes('llms-txt');
    } else if (key === 'disallow' && applies && value) {
      disallowed.push(value);
    }
  }

  return disallowed;
}

/**
 * Check if a path is disallowed by robots.txt rules.
 */
function isDisallowed(path, disallowedPaths) {
  return disallowedPaths.some((dp) => path.startsWith(dp));
}

/**
 * Extract page data from HTML.
 */
function extractPageData(html, pageUrl) {
  const data = {
    url: pageUrl,
    title: '',
    metaDescription: '',
    h1: '',
    h2s: [],
    links: [],
    jsonLd: [],
    contactInfo: {
      emails: [],
      phones: [],
      addresses: [],
    },
  };

  // Title
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) {
    data.title = decodeEntities(titleMatch[1].trim());
  }

  // Meta description
  const metaDescMatch = html.match(
    /<meta[^>]*name=["']description["'][^>]*content=["']([\s\S]*?)["'][^>]*>/i
  );
  const metaDescMatch2 = html.match(
    /<meta[^>]*content=["']([\s\S]*?)["'][^>]*name=["']description["'][^>]*>/i
  );
  if (metaDescMatch) {
    data.metaDescription = decodeEntities(metaDescMatch[1].trim());
  } else if (metaDescMatch2) {
    data.metaDescription = decodeEntities(metaDescMatch2[1].trim());
  }

  // H1
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1Match) {
    data.h1 = stripTags(decodeEntities(h1Match[1].trim()));
  }

  // H2s
  const h2Regex = /<h2[^>]*>([\s\S]*?)<\/h2>/gi;
  let h2Match;
  while ((h2Match = h2Regex.exec(html)) !== null) {
    const h2Text = stripTags(decodeEntities(h2Match[1].trim()));
    if (h2Text) data.h2s.push(h2Text);
  }

  // Internal links
  const linkRegex = /<a[^>]*href=["']([^"'#]*?)["'][^>]*>/gi;
  const baseUrl = new URL(pageUrl);
  let linkMatch;
  while ((linkMatch = linkRegex.exec(html)) !== null) {
    try {
      const href = linkMatch[1].trim();
      if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) continue;
      const resolved = new URL(href, pageUrl);
      if (resolved.hostname === baseUrl.hostname) {
        // Normalize: remove hash, trailing slash inconsistency
        resolved.hash = '';
        const normalized = resolved.href.replace(/\/$/, '');
        if (!data.links.includes(normalized)) {
          data.links.push(normalized);
        }
      }
    } catch {
      // Invalid URL, skip
    }
  }

  // JSON-LD
  const jsonLdRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let jsonLdMatch;
  while ((jsonLdMatch = jsonLdRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(jsonLdMatch[1].trim());
      data.jsonLd.push(parsed);
    } catch {
      // Invalid JSON-LD, skip
    }
  }

  // Contact info: emails
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const plainText = stripTags(html);
  let emailMatch;
  while ((emailMatch = emailRegex.exec(plainText)) !== null) {
    const email = emailMatch[0].toLowerCase();
    if (!data.contactInfo.emails.includes(email) && !email.includes('example.com') && !email.includes('sentry')) {
      data.contactInfo.emails.push(email);
    }
  }

  // Contact info: phones
  const phoneRegex = /(?:\+\d{1,3}[\s.-]?)?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}/g;
  let phoneMatch;
  while ((phoneMatch = phoneRegex.exec(plainText)) !== null) {
    const phone = phoneMatch[0].trim();
    if (phone.length >= 9 && !data.contactInfo.phones.includes(phone)) {
      data.contactInfo.phones.push(phone);
    }
  }

  return data;
}

/**
 * Strip HTML tags from a string.
 */
function stripTags(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Decode common HTML entities.
 */
function decodeEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

/**
 * Sleep for a given number of milliseconds.
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Crawl a website starting from the given URL.
 */
async function crawl({ url, depth = 3, maxPages = 50 }) {
  const baseUrl = new URL(url);
  const origin = baseUrl.origin;
  const visited = new Set();
  const pages = [];

  // Fetch and parse robots.txt
  let disallowedPaths = [];
  try {
    const robotsTxt = await fetch(`${origin}/robots.txt`);
    disallowedPaths = parseRobotsTxt(robotsTxt);
    process.stderr.write(`[info] Loaded robots.txt (${disallowedPaths.length} disallowed paths)\n`);
  } catch {
    process.stderr.write('[info] No robots.txt found, proceeding without restrictions\n');
  }

  // BFS crawl
  const queue = [{ url: baseUrl.href.replace(/\/$/, ''), currentDepth: 0 }];

  while (queue.length > 0 && pages.length < maxPages) {
    const { url: currentUrl, currentDepth } = queue.shift();

    // Normalize URL
    const normalizedUrl = currentUrl.replace(/\/$/, '');
    if (visited.has(normalizedUrl)) continue;

    const parsedUrl = new URL(normalizedUrl);

    // Check robots.txt
    if (isDisallowed(parsedUrl.pathname, disallowedPaths)) {
      process.stderr.write(`[skip] Disallowed by robots.txt: ${parsedUrl.pathname}\n`);
      continue;
    }

    // Skip non-HTML resources
    const ext = parsedUrl.pathname.split('.').pop().toLowerCase();
    const skipExtensions = ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'ico', 'css', 'js', 'pdf', 'zip', 'xml', 'json', 'woff', 'woff2', 'ttf', 'eot', 'mp4', 'mp3', 'avi', 'mov'];
    if (skipExtensions.includes(ext)) continue;

    visited.add(normalizedUrl);

    process.stderr.write(`[${pages.length + 1}/${maxPages}] Crawling: ${normalizedUrl}\n`);

    try {
      const html = await fetch(normalizedUrl);
      const pageData = extractPageData(html, normalizedUrl);
      pages.push(pageData);

      // Add discovered links to queue if within depth
      if (currentDepth < depth) {
        for (const link of pageData.links) {
          const normalizedLink = link.replace(/\/$/, '');
          if (!visited.has(normalizedLink)) {
            queue.push({ url: normalizedLink, currentDepth: currentDepth + 1 });
          }
        }
      }

      // Rate limiting: 1 request per second
      if (queue.length > 0 && pages.length < maxPages) {
        await sleep(1000);
      }
    } catch (err) {
      process.stderr.write(`[error] Failed to fetch ${normalizedUrl}: ${err.message}\n`);
    }
  }

  process.stderr.write(`\n[done] Crawled ${pages.length} pages\n\n`);
  return pages;
}

module.exports = { crawl, fetch, extractPageData, parseRobotsTxt };
