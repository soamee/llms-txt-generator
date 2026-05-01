#!/usr/bin/env node

'use strict';

const { run } = require('../src/index');

const args = process.argv.slice(2);

// Parse arguments
const url = args.find((a) => !a.startsWith('--'));
const getFlag = (name, defaultValue) => {
  const idx = args.indexOf(`--${name}`);
  if (idx === -1) return defaultValue;
  if (typeof defaultValue === 'boolean') return true;
  return args[idx + 1] || defaultValue;
};

if (!url || args.includes('--help') || args.includes('-h')) {
  process.stderr.write(`
  llms-txt-generator - Generate llms.txt files for AI discoverability

  Usage:
    llms-txt <url> [options]

  Options:
    --output <path>      Write output to a file instead of stdout
    --depth <n>          Maximum crawl depth (default: 3)
    --max-pages <n>      Maximum pages to crawl (default: 50)
    --full               Generate extended llms-full.txt with detailed summaries
    --help, -h           Show this help message

  Examples:
    npx llms-txt-generator https://example.com
    npx llms-txt-generator https://example.com --output ./public/llms.txt
    npx llms-txt-generator https://example.com --full --depth 2 --max-pages 20

`);
  process.exit(url ? 0 : 1);
}

const options = {
  url,
  output: getFlag('output', null),
  depth: parseInt(getFlag('depth', '3'), 10),
  maxPages: parseInt(getFlag('max-pages', '50'), 10),
  full: getFlag('full', false),
};

run(options).catch((err) => {
  process.stderr.write(`\nError: ${err.message}\n`);
  process.exit(1);
});
