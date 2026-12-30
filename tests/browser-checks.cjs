const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server = createServer(async (req, res) => {
  try {
    const relative = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const content = await readFile(file);
    res.writeHead(200, {'Content-Type':types[path.extname(file)] || 'application/octet-stream'}).end(content);
  } catch { res.writeHead(404).end(); }
});

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({headless:true});
    for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
      const page = await browser.newPage({viewport});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      // Test the interface locally. Third-party map availability is checked separately.
      await page.route('https://yandex.ru/**', route => route.fulfill({status:200,contentType:'text/html',body:'<title>Map fixture</title>'}));
      const open = async (hash, heading) => {
        await page.goto(base + '/' + hash,{waitUntil:'domcontentloaded'});
        await page.locator(hash && hash !== '#catalog' ? '#page' : '#home').waitFor({state:'visible'});
        if(heading) await page.waitForFunction(text => document.querySelector('#page h1')?.textContent.includes(text),heading);
      };
      await open('');
      assert.equal(await page.locator('.bulletin').count(),2);
      assert.equal(await page.locator('.hero').getAttribute('data-banner-image'),'harbor');
      await page.locator('[data-hero-step="1"]').click();
      assert.equal((await page.locator('[data-banner-title]').innerText()).replace(/\s+/g,' '),'Такелаж для флота');
      assert.equal(await page.locator('[data-banner-link]').getAttribute('href'),'#/catalog/rigging');
      await page.locator('[data-hero-index="2"]').click();
      assert.equal((await page.locator('[data-banner-title]').innerText()).replace(/\s+/g,' '),'Доставка и самовывоз');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('.hero').getAttribute('data-banner-image'),'harbor');
      assert.equal(await page.locator('[data-hero-index="0"]').getAttribute('aria-current'),'true');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('[data-news="1"]').click();
      assert.match(await page.locator('.bulletin:not([hidden])').innerText(),/Доставка/);
      assert.equal(await page.locator('#certificates').count(),0);
      const galleryCount = await page.locator('#home [data-gallery-photo]').count();
      assert.ok(galleryCount >= 2);
      const first = page.locator('#home [data-gallery-photo]').first();
      await first.click();
      await page.locator('.gallery-dialog').waitFor({state:'visible'});
      assert.equal(await page.locator('[data-gallery-count]').innerText(),'1 / ' + galleryCount);
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('[data-gallery-count]').innerText(),'2 / ' + galleryCount);
      await page.keyboard.press('Escape');
      await page.locator('.gallery-dialog').waitFor({state:'hidden'});
      assert.equal(await first.evaluate(el => el === document.activeElement),true);

      await open('#/company','Снабжение флота');
      assert.equal(await page.locator('#page [data-gallery-photo]').count(),galleryCount);
      await page.locator('#page [data-gallery-photo]').last().click();
      assert.equal(await page.locator('[data-gallery-count]').innerText(),galleryCount + ' / ' + galleryCount);
      await page.locator('[data-gallery-close]').click();
      assert.equal(await page.locator('.gallery-dialog').isVisible(),false);

      await open('#/contacts','Контакты');
      assert.equal(await page.locator('#page a[href="tel:+79046238615"]').count(),1);
      assert.equal(await page.locator('#page a[href="tel:+79146973564"]').count(),1);
      assert.equal(await page.locator('#page [data-content="contacts.officeAddress"]').innerText(),'ул. Тимирязева, 27, стр. 2');
      const map = page.locator('.contacts-map iframe');
      assert.equal(await map.isVisible(),true);
      const mapUrl = new URL(await map.getAttribute('src'));
      assert.equal(mapUrl.searchParams.get('ll'),'132.020924,43.246955');
      assert.match(mapUrl.searchParams.get('pt'),/^132\.020924,43\.246955,/);
      const max = page.locator('#page [data-max-link]');
      assert.equal(await max.isVisible(),true);
      assert.equal(await max.getAttribute('href'),"https://max.ru/u/f9LHodD0cOLtBitbfGsPuuwSS6BOLI8rC0Y43KDjb-tL1AIq7gkVL0KRwM4");
      const footerMax = page.locator('.footnote [data-max-link]');
      assert.equal(await footerMax.isVisible(),true);
      assert.equal(await footerMax.getAttribute('href'),await max.getAttribute('href'));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

      await open('#/catalog/rigging','Такелаж');
      assert.match(await page.locator('#page h1').innerText(),/Такелаж/);
      await open('#/product/turnbuckle','Талреп судовой');
      assert.equal(await page.locator('#page h1').innerText(),'Талреп судовой');
      const size = page.locator('#page [data-size-for="turnbuckle"]').first();
      await size.selectOption({label:'М5'});
      await page.locator('#page [data-add="turnbuckle"]').first().click();
      assert.equal(await page.locator('#cart-count').innerText(),'1');
      await open('#/cart','Корзина');
      assert.match(await page.locator('#page').innerText(),/Талреп судовой/);
      assert.deepEqual(errors,[]);
      console.log('PASS',viewport.width,'carousel, gallery and keyboard, contacts, catalog, variant and basket');
      await page.close();
    }
  } finally {
    if(browser) await browser.close();
    server.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
