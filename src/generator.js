'use strict';

const { extractOrganizationInfo, formatLlmsTxt, formatLlmsFullTxt } = require('./templates');

/**
 * Generate llms.txt content from crawled page data.
 *
 * @param {Array} pages - Array of page data objects from the crawler
 * @param {Object} options - Generation options
 * @param {boolean} options.full - Whether to generate the extended version
 * @returns {string} The formatted llms.txt content
 */
function generate(pages, options = {}) {
  if (!pages || pages.length === 0) {
    return '# No pages found\n\n> Could not extract any content from the provided URL.\n';
  }

  const orgInfo = extractOrganizationInfo(pages);

  if (options.full) {
    return formatLlmsFullTxt(pages, orgInfo);
  }

  return formatLlmsTxt(pages, orgInfo);
}

module.exports = { generate };
