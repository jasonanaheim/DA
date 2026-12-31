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
  telephone: '+1-714-478-0556',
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
console.log('PASS: seven metadata sets, AutoWash services, privacy, six sitemap URLs and robots.txt.');
