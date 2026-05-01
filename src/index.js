'use strict';

const fs = require('fs');
const path = require('path');
const { crawl } = require('./crawler');
const { generate } = require('./generator');

/**
 * Main entry point for the llms-txt-generator.
 *
 * @param {Object} options
 * @param {string} options.url - The URL to crawl
 * @param {string|null} options.output - Output file path (null for stdout)
 * @param {number} options.depth - Maximum crawl depth
 * @param {number} options.maxPages - Maximum number of pages to crawl
 * @param {boolean} options.full - Whether to generate extended version
 */
async function run(options) {
  const { url, output, depth, maxPages, full } = options;

  // Validate URL
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('URL must use http or https protocol');
    }
  } catch (err) {
    throw new Error(`Invalid URL: ${url}. Please provide a valid HTTP(S) URL.`);
  }

  process.stderr.write(`\nllms-txt-generator v1.0.0\n`);
  process.stderr.write(`========================\n`);
  process.stderr.write(`Target: ${parsedUrl.href}\n`);
  process.stderr.write(`Depth: ${depth} | Max pages: ${maxPages} | Mode: ${full ? 'full' : 'standard'}\n\n`);

  // Crawl
  const pages = await crawl({ url: parsedUrl.href, depth, maxPages });

  // Generate
  const content = generate(pages, { full });

  // Output
  if (output) {
    const outputPath = path.resolve(output);
    const outputDir = path.dirname(outputPath);

    // Create directory if it doesn't exist
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    fs.writeFileSync(outputPath, content, 'utf8');
    process.stderr.write(`Output written to: ${outputPath}\n`);

    // If --full flag, also write standard version alongside
    if (full) {
      const standardContent = generate(pages, { full: false });
      const standardPath = outputPath.replace(/llms-full\.txt$/, 'llms.txt');
      if (standardPath !== outputPath) {
        fs.writeFileSync(standardPath, standardContent, 'utf8');
        process.stderr.write(`Standard version written to: ${standardPath}\n`);
      }
    }
  } else {
    process.stdout.write(content);
  }
}

module.exports = { run, crawl, generate };
