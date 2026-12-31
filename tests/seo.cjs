const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const pages = ['index.html', 'html/pricing.html', 'html/gallery.html',
  'html/aboutus.html', 'html/contact.html', 'html/faq.html'];
const titles = new Set();
const descriptions = new Set();

const host = 'https://www.doubleadetailing.com';
const canonical = file => host + (file === 'index.html' ? '/' : '/' + file);
const image = host + '/images/gallery2.jpg';
const booking = 'html/booknow.html';

// Check displayed numbers, metadata and link targets, including the shared header.
const phone = '714-478-0556';
const dial = '+17144780556';
const email = 'doubleadetailing@gmail.com';
const phonePattern = /(?<!\d)(?:\+?1[ .\u2010-\u2015-]?)?\(?\d{3}\)?[ .\u2010-\u2015-]?\d{3}[ .\u2010-\u2015-]?\d{4}(?!\d)/g;
for (const file of [...pages, booking, 'javascript/site-header.js']) {
  const source = read(file).replace(/<!--[\s\S]*?-->/g, '');
  for (const number of source.match(phonePattern) || []) {
    assert([phone, dial].includes(number), file + ': unexpected phone number ' + number);
  }
  const links = [...source.matchAll(/<a\b[^>]*\bhref=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)];
  const calls = links.filter(([, href, label]) => /^tel:/i.test(href) || label.includes(phone));
  assert(calls.length, file + ': missing call link');
  const body = source.split('</head>').pop();
  assert.strictEqual(body.split(phone).length - 1, calls.length, file + ': unlinked phone number');
  for (const [, href, label] of calls) {
    assert.strictEqual(href, 'tel:' + dial, file + ': call destination');
    assert(label.includes(phone), file + ': call label');
  }
  const emails = links.filter(([, href, label]) => /^mailto/i.test(href) || label.includes(email));
  if (file === booking) assert(emails.length, 'booking footer email link');
  for (const [, href, label] of emails) {
    assert.strictEqual(href, 'mailto:' + email, file + ': email destination');
    assert.strictEqual(label.trim(), email, file + ': email label');
  }
}

for (const file of [...pages, booking]) {
  const html = read(file);
  const head = html.match(/<head>([\s\S]*?)<\/head>/i)[1];
  const titleMatches = [...head.matchAll(/<title>(.*?)<\/title>/g)];
  assert.strictEqual(titleMatches.length, 1, file + ': one title');
  const title = titleMatches[0][1].trim();
  const metas = [...head.matchAll(/<meta\s+(?:name|property)="([^"]+)"\s+content="([^"]*)"\s*\/?>/g)];
  const meta = {};
  for (const [, key, value] of metas) {
    assert(!(key in meta), file + ': duplicate ' + key);
    meta[key] = value;
  }
  assert(meta.description, file + ': description');
  assert(!titles.has(title), file + ': unique title');
  assert(!descriptions.has(meta.description), file + ': unique description');
  titles.add(title);
  descriptions.add(meta.description);
  assert.strictEqual(meta['og:title'], title);
  assert.strictEqual(meta['twitter:title'], title);
  assert.strictEqual(meta['og:description'], meta.description);
  assert.strictEqual(meta['twitter:description'], meta.description);
  assert.strictEqual(meta['og:type'], 'website');
  assert.strictEqual(meta['og:site_name'], 'Double A Detailing');
  assert.strictEqual(meta['twitter:card'], 'summary_large_image');
  const links = [...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
  assert.deepStrictEqual(links.map(match => match[1]), [canonical(file)], file);
  assert.strictEqual(meta['og:url'], canonical(file));
  assert.strictEqual(meta['og:image'], image);
  assert.strictEqual(meta['twitter:image'], image);
  assert(meta['og:image:alt']);
  assert.strictEqual(meta['twitter:image:alt'], meta['og:image:alt']);
  assert(!/noindex|localhost|file:\/\//i.test(head));
  assert.strictEqual((html.match(/<h1\b/g) || []).length, 1);
  if (file === booking) assert.match(title, /Book Mobile Detailing in Orange County \| Double A Detailing/);
}

assert(fs.readdirSync(path.join(root, 'images')).includes('gallery2.jpg'));
const home = read('index.html');
assert.match(home, /<h1>[^<]*Orange County[^<]*<\/h1>/);
const pricing = read('html/pricing.html');
const packages = ['Premium Full Detail', 'Standard Full Detail', 'Standard Interior', 'Wash & Wax Detail'];
for (const name of packages) {
  assert(pricing.includes('<h3>' + name.replace('&', '&amp;') + '</h3>'), name);
}
const blocks = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
assert.strictEqual(blocks.length, 1);
assert.deepStrictEqual(JSON.parse(blocks[0][1]), {
  '@context': 'https://schema.org',
  '@type': 'AutoWash',
  url: host + '/',
  image,
  makesOffer: packages.map(name => ({
    '@type': 'Offer',
    itemOffered: { '@type': 'Service', name },
  })),
  name: 'Double A Detailing',
  description: 'Mobile car wash and auto detailing in Orange County, California.',
  telephone: dial,
  email: 'doubleadetailing@gmail.com',
  areaServed: { '@type': 'AdministrativeArea', name: 'Orange County, California' },
});

const legacy = read(booking);
assert(!/Hampshire/i.test(legacy), 'private street address removed');
assert(legacy.includes('https://book.squareup.com/appointments/44gms204616cty/location/LER7N49PR71JM/services'));
assert(!legacy.includes('acuityscheduling.com'));

const sitemap = read('sitemap.xml');
assert(sitemap.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
const locs = [...sitemap.matchAll(/<url><loc>(.*?)<\/loc><\/url>/g)].map(match => match[1]);
assert.deepStrictEqual(locs.sort(), pages.map(canonical).sort());
assert.strictEqual(read('robots.txt').trim(), 'User-agent: *\nAllow: /\n\nSitemap: ' + host + '/sitemap.xml');
console.log('PASS: contact links, seven metadata sets, AutoWash services, privacy, six sitemap URLs and robots.txt.');
