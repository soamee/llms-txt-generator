# llms-txt-generator

[![npm version](https://img.shields.io/npm/v/llms-txt-generator.svg)](https://www.npmjs.com/package/llms-txt-generator)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org)

Generate `llms.txt` files for AI discoverability. Crawl your website and create structured content that helps LLMs (ChatGPT, Claude, Perplexity, etc.) understand your site.

## What is llms.txt?

`llms.txt` is an emerging standard that provides a structured, machine-readable summary of a website's content. Similar to how `robots.txt` communicates with web crawlers, `llms.txt` helps large language models understand what your website is about, what services you offer, and how to reference your content accurately.

By placing an `llms.txt` file at the root of your website, you make it easier for AI assistants to:
- Accurately describe your business
- Reference the correct pages and services
- Provide up-to-date information about your company
- Link to relevant content when answering user queries

## Installation

### Using npx (no install required)

```bash
npx llms-txt-generator https://yourwebsite.com
```

### Global install

```bash
npm install -g llms-txt-generator
llms-txt https://yourwebsite.com
```

## Usage

### Basic usage (outputs to stdout)

```bash
npx llms-txt-generator https://yourwebsite.com
```

### Save to a file

```bash
npx llms-txt-generator https://yourwebsite.com --output ./public/llms.txt
```

### Generate extended version with detailed summaries

```bash
npx llms-txt-generator https://yourwebsite.com --full --output ./public/llms-full.txt
```

### Custom crawl settings

```bash
npx llms-txt-generator https://yourwebsite.com --depth 2 --max-pages 20
```

## CLI Options

| Option | Description | Default |
|---|---|---|
| `<url>` | The website URL to crawl (required) | - |
| `--output <path>` | Write output to a file instead of stdout | stdout |
| `--depth <n>` | Maximum crawl depth (how many links deep to follow) | `3` |
| `--max-pages <n>` | Maximum number of pages to crawl | `50` |
| `--full` | Generate extended `llms-full.txt` with detailed page summaries | `false` |
| `--help, -h` | Show help message | - |

## Output Format

The generated `llms.txt` follows a structured Markdown format:

```markdown
# Company Name

> Brief description of the company or website.

## Services & Solutions

- [Service Name](https://example.com/service): Description of the service.

## About

- [About Us](https://example.com/about): Company information.

## Blog & Articles

- [Article Title](https://example.com/blog/article): Article description.

## Contact

- Email: info@example.com
- Phone: +1 234 567 890
```

Pages are automatically categorized into sections (Services, Blog, About, Cases, etc.) based on URL patterns. The tool extracts:

- **Company name** from Organization schema (JSON-LD) or the homepage `<title>` tag
- **Description** from the homepage meta description
- **Page titles** from `<h1>` tags or `<title>` tags
- **Page descriptions** from meta description tags
- **Contact info** from page content and structured data
- **Social links** from Organization schema `sameAs` property

## Features

- **Zero dependencies** -- uses only Node.js built-in modules
- **Respects robots.txt** -- skips disallowed paths
- **Rate limiting** -- 1 request per second to avoid overloading servers
- **Smart categorization** -- groups pages by type (services, blog, about, etc.)
- **JSON-LD extraction** -- leverages structured data for richer output
- **Redirect handling** -- follows HTTP redirects automatically
- **Progress output** -- shows crawl progress on stderr

## Programmatic Usage

```javascript
const { crawl, generate } = require('llms-txt-generator');

async function main() {
  const pages = await crawl({
    url: 'https://yourwebsite.com',
    depth: 3,
    maxPages: 50,
  });

  const llmsTxt = generate(pages);
  console.log(llmsTxt);

  // Extended version
  const llmsFullTxt = generate(pages, { full: true });
  console.log(llmsFullTxt);
}

main();
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License. See [LICENSE](LICENSE) for details.

---

Built by [Soamee](https://soamee.com) -- Digital Product Studio
