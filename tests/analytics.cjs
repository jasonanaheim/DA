const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const source = fs.readFileSync('javascript/analytics.js', 'utf8');
new Function(source);

const bookingUrl = 'https://book.squareup.com/appointments/44gms204616cty/location/LER7N49PR71JM/services';
const linkCounts = {
  'index.html': 9,
  'html/pricing.html': 6,
  'html/gallery.html': 2,
  'html/aboutus.html': 2,
  'html/contact.html': 3,
  'html/faq.html': 3,
  'html/booknow.html': 2,
};
const pages = Object.keys(linkCounts);
function bookingLinks(markup) {
  return markup.split('href="' + bookingUrl + '"').length - 1;
}
assert.strictEqual(bookingLinks(fs.readFileSync('javascript/site-header.js', 'utf8')), 1);
for (const file of pages) {
  const html = fs.readFileSync(file, 'utf8');
  assert.strictEqual(bookingLinks(html), linkCounts[file], file);
  assert(html.includes('<site-header'), file + ': shared booking link');
  assert(html.includes('analytics.css?v=20260903-1'), file + ': consent CSS');
  assert(html.includes('analytics.js?v=20260903-1'), file + ': analytics script');
}

for (const file of ['index.html', 'html/pricing.html']) {
  const html = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const home = file === 'index.html';
  const wrapper = home ? 'menu-row' : 'package-card';
  const title = home ? /<div class="menu-title">([^<]+)<\/div>/ : /<h3>([^<]+)<\/h3>/;
  const articles = [...html.matchAll(/<article\b[^>]*class="([^"]*)"[^>]*>([\s\S]*?)<\/article>/g)];
  const packages = articles.filter(([, classes]) => classes.split(/\s+/).includes(wrapper));
  assert.strictEqual(packages.length, 4, file + ': package wrappers');
  for (const [, , body] of packages) {
    assert(body.match(title)?.[1].trim(), file + ': missing package title');
    assert.strictEqual(bookingLinks(body), 1, file + ': one Square link per package');
  }
}

assert(!/FormData|querySelector\([^)]*(?:email|number|carDetails|hearAbout|message)/.test(source),
  'analytics does not inspect form fields');

function run(saved) {
  const listeners = {};
  const store = new Map(saved ? [['da_analytics_consent_v1', saved]] : []);
  const appendedScripts = [];
  const elements = [];
  function button(className) {
    return { className, listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; }, focus() {} };
  }
  function element(tag) {
    const el = {
      tagName: tag.toUpperCase(), hidden: false, className: '', dataset: {}, listeners: {},
      setAttribute() {}, addEventListener(type, fn) { this.listeners[type] = fn; }, focus() {},
    };
    Object.defineProperty(el, 'innerHTML', { set() {
      el.accept = button('analytics-consent__accept');
      el.decline = button('analytics-consent__decline');
    }});
    el.querySelector = selector => selector.includes('accept') ? el.accept : el.decline;
    return el;
  }
  const document = {
    readyState: 'loading', head: { append(node) { appendedScripts.push(node); } },
    body: { append(node) { elements.push(node); } },
    createElement: element,
    querySelector(selector) { return selector === '.analytics-choices' ? elements.find(x => x.className === 'analytics-choices') : null; },
    addEventListener(type, fn) { listeners[type] = fn; },
  };
  const context = {
    document,
    addEventListener(type, fn) { listeners[type] = fn; },
    location: { protocol: 'https:', hostname: 'doubleadetailing.netlify.app', pathname: '/' },
    localStorage: { getItem: key => store.get(key) || null, setItem: (key, value) => store.set(key, value) },
    console,
  };
  context.window = context;
  vm.runInNewContext(source, context);
  listeners.DOMContentLoaded();
  return { context, store, elements, appendedScripts, listeners };
}

const undecided = run();
assert.strictEqual(undecided.appendedScripts.length, 0, 'no Google script before consent');
assert.strictEqual(undecided.context.dataLayer, undefined, 'no data layer before consent');
const panel = undecided.elements.find(x => x.className === 'analytics-consent');
panel.accept.listeners.click();
assert.strictEqual(undecided.store.get('da_analytics_consent_v1'), 'accepted');
assert.strictEqual(undecided.appendedScripts.length, 1, 'one Google script after acceptance');
assert.strictEqual(undecided.appendedScripts[0].src,
  'https://www.googletagmanager.com/gtag/js?id=G-9N49QPVB24');
assert.strictEqual(undecided.context.dataLayer.length, 3, 'consent, js and config only');
undecided.context.daAnalytics.track('book_now_click', { placement: 'hero', booking_provider: 'square' });
assert.strictEqual(undecided.context.dataLayer.length, 4);
const bookingAnchor = {
  tagName: 'A',
  getAttribute: () => bookingUrl,
  closest: () => null,
};
undecided.listeners.click({ composedPath: () => [bookingAnchor, { tagName: 'SITE-HEADER' }] });
const bookingEvent = undecided.context.dataLayer[4];
assert.strictEqual(bookingEvent[1], 'book_now_click');
assert.deepStrictEqual(JSON.parse(JSON.stringify(bookingEvent[2])), {
  page_path: '/', placement: 'header', booking_provider: 'square',
});

const disableKey = 'ga-disable-G-9N49QPVB24';
const layer = undecided.context.dataLayer;
panel.decline.listeners.click();
assert.strictEqual(undecided.context[disableKey], true);
assert.deepStrictEqual(Array.from(layer.at(-1)).slice(0, 2), ['consent', 'update']);
assert.strictEqual(layer.at(-1)[2].analytics_storage, 'denied');
panel.accept.listeners.click();
assert.strictEqual(undecided.context[disableKey], false);
assert.deepStrictEqual(Array.from(layer.at(-1)).slice(0, 2), ['consent', 'update']);
assert.strictEqual(layer.at(-1)[2].analytics_storage, 'granted');
assert.strictEqual(undecided.appendedScripts.length, 1);
assert.strictEqual(layer.filter(entry => entry[0] === 'config').length, 1);

const otherTab = run('accepted');
const consentKey = 'da_analytics_consent_v1';
const clickSquare = () => otherTab.listeners.click({ composedPath: () => [bookingAnchor] });
otherTab.store.set(consentKey, 'declined');
clickSquare(); // A click can run before the queued storage event.
assert.strictEqual(otherTab.context[disableKey], true);
assert.strictEqual(otherTab.context.dataLayer.at(-1)[2].analytics_storage, 'denied');
assert.strictEqual(otherTab.context.dataLayer.filter(e => e[0] === 'event').length, 0);
otherTab.store.set(consentKey, 'accepted');
otherTab.listeners.storage({ key: consentKey });
assert.strictEqual(otherTab.context[disableKey], false);
clickSquare();
assert.strictEqual(otherTab.context.dataLayer.at(-1)[1], 'book_now_click');
otherTab.store.set(consentKey, 'declined');
otherTab.listeners.storage({ key: consentKey });
assert.strictEqual(otherTab.context[disableKey], true);
clickSquare();
assert.strictEqual(otherTab.context.dataLayer.filter(e => e[0] === 'event').length, 1);
assert.strictEqual(otherTab.appendedScripts.length, 1);

otherTab.store.set(consentKey, 'accepted');
otherTab.listeners.pageshow({ persisted: true });
assert.strictEqual(otherTab.context[disableKey], false);
otherTab.store.clear();
otherTab.listeners.storage({ key: null });
assert.strictEqual(otherTab.context[disableKey], true);
assert.strictEqual(otherTab.elements[0].hidden, false);

const privatePage = run();
privatePage.context.localStorage.setItem = () => { throw new Error('Storage blocked'); };
privatePage.elements[0].accept.listeners.click();
privatePage.listeners.click({ composedPath: () => [bookingAnchor] });
assert.strictEqual(privatePage.context.dataLayer.at(-1)[1], 'book_now_click');
privatePage.elements[0].decline.listeners.click();
assert.strictEqual(privatePage.context[disableKey], true);

const bookingPage = fs.readFileSync('html/booknow.html', 'utf8');
assert(/class="bookNowContainer"[\s\S]*<footer/.test(bookingPage));
assert(/\.bookNowContainer ~ footer:focus-within ~ \.analytics-consent\s*\{[^}]*position: static/.test(
  fs.readFileSync('css/analytics.css', 'utf8')), 'notice flows after focused booking footer');

const declined = run('declined');
assert.strictEqual(declined.appendedScripts.length, 0, 'saved decline stays off');
declined.context.daAnalytics.track('contact_click', { method: 'phone', placement: 'header' });
assert.strictEqual(declined.context.dataLayer, undefined, 'declined actions are not queued');

const accepted = run('accepted');
assert.strictEqual(accepted.appendedScripts.length, 1, 'saved acceptance loads once');
assert(accepted.elements.some(x => x.className === 'analytics-choices'), 'preference can be reopened');

for (const file of pages) {
  const state = run();
  state.context.location.pathname = '/' + file;
  const isHome = file === 'index.html';
  const cardClass = isHome ? '.menu-row' : '.package-card';
  const card = isHome || file === 'html/pricing.html' ? {
    querySelector: selector => selector.split(', ').includes(isHome ? '.menu-title' : 'h3')
      ? { textContent: 'Wash & Wax Detail' } : null,
  } : null;
  const anchor = {
    ...bookingAnchor,
    closest: selector => selector.split(', ').includes(cardClass) ? card : null,
  };
  const click = () => state.listeners.click({ composedPath: () => [anchor] });
  click();
  assert.strictEqual(state.context.dataLayer, undefined);
  state.elements[0].accept.listeners.click();
  click();
  state.elements[0].decline.listeners.click();
  click();
  const events = state.context.dataLayer.filter(entry => entry[0] === 'event');
  assert.strictEqual(events.length, 1);
  assert.strictEqual(events[0][1], 'book_now_click');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(events[0][2])), {
    page_path: isHome ? '/' : '/' + file,
    placement: card ? 'package' : 'body',
    booking_provider: 'square',
    ...(card ? { package_key: 'wash_wax_detail' } : {}),
  });

  state.context.location.pathname = '/' + file.replace(/\.html$/, '');
  state.elements[0].accept.listeners.click();
  click();
  const last = state.context.dataLayer.at(-1);
  assert.strictEqual(last[2].page_path, isHome ? '/' : '/' + file);
}

console.log('PASS: consent gating, saved choices, GA4 load, Square routes and package attribution.');
