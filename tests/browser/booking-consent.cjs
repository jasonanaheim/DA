// Serve the site on localhost:8000, then run with Playwright and Chrome available.
// Use a fresh context for each choice. Localhost keeps the Google tag disabled.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function check(browser, width, height, choice) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  try {
    await page.goto('http://127.0.0.1:' + (process.env.PORT || 8000) + '/html/booknow.html');
    await page.evaluate(() => document.fonts.ready);
    const links = page.locator('footer a');
    const notice = page.locator('.analytics-consent');
    const count = await links.count();
    assert(count > 0);
    await links.first().click();
    assert(await notice.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= window.innerHeight;
    }), 'notice remains visible after placeholder navigation');
    await page.locator('.bookNowContainer a').focus();
    // Phone links precede the footer. Walk the actual tab order in both directions.
    for (const key of ['Tab', 'Shift+Tab']) {
      if (key === 'Shift+Tab') {
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        assert(await notice.locator('.analytics-consent__decline:focus').count());
      }
      let checked = 0;
      for (let step = 0; step < count + 10 && checked < count; step++) {
        await page.keyboard.press(key);
        if (!await page.locator('footer a:focus').count()) continue;
        const index = key === 'Tab' ? checked : count - 1 - checked;
        const visible = await links.nth(index).evaluate(link => {
          const rect = link.getBoundingClientRect();
          const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
          return document.activeElement === link && link.contains(hit);
        });
        assert(visible, width + '×' + height + ' ' + key + ': covered footer link ' + index);
        checked++;
      }
      assert.equal(checked, count, key + ': incomplete footer traversal');
    }
    await links.last().focus();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const button = page.locator('.analytics-consent__' + choice);
    const rect = await button.boundingBox();
    // No locator retries. A layout shift between pointer down and up loses this click.
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    assert.equal(await notice.isHidden(), true, width + ': first click on ' + choice);
    assert.equal(await page.evaluate(() => localStorage.getItem('da_analytics_consent_v1')),
      choice === 'accept' ? 'accepted' : 'declined');
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const [width, height] of [
      [320, 568], [390, 844], [667, 375], [844, 390], [932, 430], [1280, 600], [1280, 800],
    ]) {
      for (const choice of ['accept', 'decline']) {
        await check(browser, width, height, choice);
        console.log('PASS', width, height, choice);
      }
    }
  } finally {
    await browser.close();
  }
})();
