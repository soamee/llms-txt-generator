'use strict';

/**
 * Categorize a URL path into a page type.
 */
function categorizePage(url) {
  const path = new URL(url).pathname.toLowerCase();

  if (path === '/' || path === '') return 'main';
  if (path.match(/\/(blog|post|article|news|press)/)) return 'blog';
  if (path.match(/\/(service|solution|product|offering|feature)/)) return 'services';
  if (path.match(/\/(about|team|company|who-we-are|nosotros|sobre)/)) return 'about';
  if (path.match(/\/(contact|contacto|kontakt|contato)/)) return 'contact';
  if (path.match(/\/(case|portfolio|project|trabajo|work|cliente)/)) return 'cases';
  if (path.match(/\/(career|job|hiring|empleo|trabajo)/)) return 'careers';
  if (path.match(/\/(pricing|plan|price)/)) return 'pricing';
  if (path.match(/\/(faq|help|support)/)) return 'faq';
  if (path.match(/\/(legal|privacy|cookie|terms|politic|datenschutz|impressum|aviso-legal)/)) return 'legal';
  if (path.match(/\/(technology|tech|stack|tool)/)) return 'technology';
  if (path.match(/\/(partner|client|customer)/)) return 'partners';

  return 'other';
}

/**
 * Get a human-readable label for a category.
 */
function getCategoryLabel(category) {
  const labels = {
    main: 'Main',
    blog: 'Blog & Articles',
    services: 'Services & Solutions',
    about: 'About',
    contact: 'Contact',
    cases: 'Case Studies & Portfolio',
    careers: 'Careers',
    pricing: 'Pricing',
    faq: 'FAQ & Support',
    legal: 'Legal',
    technology: 'Technology',
    partners: 'Partners & Clients',
    other: 'Other Pages',
  };
  return labels[category] || 'Other Pages';
}

/**
 * Extract organization info from JSON-LD data across all pages.
 */
function extractOrganizationInfo(pages) {
  const info = {
    name: '',
    description: '',
    url: '',
    logo: '',
    email: '',
    phone: '',
    address: '',
    sameAs: [],
  };

  for (const page of pages) {
    for (const ld of page.jsonLd) {
      const items = Array.isArray(ld) ? ld : [ld];
      for (const item of items) {
        if (item['@type'] === 'Organization' || item['@type'] === 'LocalBusiness') {
          if (item.name && !info.name) info.name = item.name;
          if (item.description && !info.description) info.description = item.description;
          if (item.url && !info.url) info.url = item.url;
          if (item.logo) info.logo = typeof item.logo === 'string' ? item.logo : item.logo.url || '';
          if (item.email && !info.email) info.email = item.email;
          if (item.telephone && !info.phone) info.phone = item.telephone;
          if (item.address) {
            const addr = item.address;
            if (typeof addr === 'string') {
              info.address = addr;
            } else if (addr.streetAddress) {
              info.address = [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode, addr.addressCountry]
                .filter(Boolean)
                .join(', ');
            }
          }
          if (item.sameAs) {
            const links = Array.isArray(item.sameAs) ? item.sameAs : [item.sameAs];
            info.sameAs = [...new Set([...info.sameAs, ...links])];
          }
        }
      }
    }
  }

  // Fallback: use homepage title
  if (!info.name && pages.length > 0) {
    const homepage = pages[0];
    info.name = homepage.title.split(/[|\-–—]/)[0].trim();
  }

  // Fallback: use homepage meta description
  if (!info.description && pages.length > 0) {
    info.description = pages[0].metaDescription;
  }

  return info;
}

/**
 * Group pages by category.
 */
function groupPagesByCategory(pages) {
  const groups = {};
  for (const page of pages) {
    const category = categorizePage(page.url);
    if (!groups[category]) groups[category] = [];
    groups[category].push(page);
  }
  return groups;
}

/**
 * Format a standard llms.txt output.
 */
function formatLlmsTxt(pages, orgInfo) {
  const lines = [];

  // Header
  lines.push(`# ${orgInfo.name}`);
  lines.push('');

  // Description
  if (orgInfo.description) {
    lines.push(`> ${orgInfo.description}`);
    lines.push('');
  }

  // Group pages
  const groups = groupPagesByCategory(pages);

  // Order of sections
  const sectionOrder = ['services', 'about', 'cases', 'technology', 'blog', 'partners', 'careers', 'pricing', 'faq', 'contact', 'legal', 'other'];

  for (const category of sectionOrder) {
    if (!groups[category] || groups[category].length === 0) continue;

    lines.push(`## ${getCategoryLabel(category)}`);
    lines.push('');

    for (const page of groups[category]) {
      const title = page.h1 || page.title || page.url;
      const desc = page.metaDescription ? `: ${page.metaDescription}` : '';
      lines.push(`- [${title}](${page.url})${desc}`);
    }

    lines.push('');
  }

  // Contact info
  const allEmails = [...new Set(pages.flatMap((p) => p.contactInfo.emails))];
  const allPhones = [...new Set(pages.flatMap((p) => p.contactInfo.phones))];

  if (allEmails.length > 0 || allPhones.length > 0 || orgInfo.email || orgInfo.phone) {
    lines.push('## Contact');
    lines.push('');
    const emails = [...new Set([orgInfo.email, ...allEmails].filter(Boolean))];
    const phones = [...new Set([orgInfo.phone, ...allPhones].filter(Boolean))];
    if (emails.length > 0) lines.push(`- Email: ${emails[0]}`);
    if (phones.length > 0) lines.push(`- Phone: ${phones[0]}`);
    if (orgInfo.address) lines.push(`- Address: ${orgInfo.address}`);
    lines.push('');
  }

  // Social links
  if (orgInfo.sameAs.length > 0) {
    lines.push('## Social');
    lines.push('');
    for (const link of orgInfo.sameAs) {
      const platformMatch = link.match(/(?:www\.)?([a-z]+)\./i);
      const platform = platformMatch ? platformMatch[1].charAt(0).toUpperCase() + platformMatch[1].slice(1) : 'Link';
      lines.push(`- [${platform}](${link})`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Format an extended llms-full.txt output with detailed page summaries.
 */
function formatLlmsFullTxt(pages, orgInfo) {
  const lines = [];

  // Header
  lines.push(`# ${orgInfo.name} - Full Documentation`);
  lines.push('');

  if (orgInfo.description) {
    lines.push(`> ${orgInfo.description}`);
    lines.push('');
  }

  // Group pages
  const groups = groupPagesByCategory(pages);

  const sectionOrder = ['main', 'services', 'about', 'cases', 'technology', 'blog', 'partners', 'careers', 'pricing', 'faq', 'contact', 'legal', 'other'];

  for (const category of sectionOrder) {
    if (!groups[category] || groups[category].length === 0) continue;

    lines.push(`## ${getCategoryLabel(category)}`);
    lines.push('');

    for (const page of groups[category]) {
      const title = page.h1 || page.title || page.url;
      lines.push(`### [${title}](${page.url})`);
      lines.push('');

      if (page.metaDescription) {
        lines.push(page.metaDescription);
        lines.push('');
      }

      if (page.h2s.length > 0) {
        lines.push('**Sections:**');
        for (const h2 of page.h2s) {
          lines.push(`- ${h2}`);
        }
        lines.push('');
      }

      // JSON-LD summary
      for (const ld of page.jsonLd) {
        const items = Array.isArray(ld) ? ld : [ld];
        for (const item of items) {
          if (item['@type'] === 'FAQPage' && item.mainEntity) {
            lines.push('**FAQ:**');
            const faqs = Array.isArray(item.mainEntity) ? item.mainEntity : [item.mainEntity];
            for (const faq of faqs.slice(0, 5)) {
              if (faq.name) lines.push(`- Q: ${faq.name}`);
            }
            lines.push('');
          }
          if (item['@type'] === 'Product' || item['@type'] === 'Service') {
            if (item.name) lines.push(`**${item['@type']}:** ${item.name}`);
            if (item.description) lines.push(item.description);
            lines.push('');
          }
        }
      }
    }
  }

  // Contact info (same as standard)
  const allEmails = [...new Set(pages.flatMap((p) => p.contactInfo.emails))];
  const allPhones = [...new Set(pages.flatMap((p) => p.contactInfo.phones))];

  if (allEmails.length > 0 || allPhones.length > 0 || orgInfo.email || orgInfo.phone) {
    lines.push('## Contact Information');
    lines.push('');
    const emails = [...new Set([orgInfo.email, ...allEmails].filter(Boolean))];
    const phones = [...new Set([orgInfo.phone, ...allPhones].filter(Boolean))];
    if (emails.length > 0) lines.push(`- Email: ${emails.join(', ')}`);
    if (phones.length > 0) lines.push(`- Phone: ${phones.join(', ')}`);
    if (orgInfo.address) lines.push(`- Address: ${orgInfo.address}`);
    lines.push('');
  }

  if (orgInfo.sameAs.length > 0) {
    lines.push('## Social Profiles');
    lines.push('');
    for (const link of orgInfo.sameAs) {
      lines.push(`- ${link}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

module.exports = {
  categorizePage,
  getCategoryLabel,
  extractOrganizationInfo,
  groupPagesByCategory,
  formatLlmsTxt,
  formatLlmsFullTxt,
};
