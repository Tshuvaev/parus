const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const count = (pattern, value = html) => [...value.matchAll(pattern)].length;

test('all storefront scripts parse', () => {
  for (const file of fs.readdirSync(root).filter(f => f.endsWith('.js'))) {
    cp.execFileSync(process.execPath, ['--check', path.join(root, file)]);
  }
});

test('local HTML assets and scripts exist', () => {
  for (const match of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const ref = match[1];
    if (/^(?:[a-z]+:|#|\/\/)/i.test(ref)) continue;
    assert.ok(fs.existsSync(path.resolve(root, ref.split(/[?#]/)[0])), ref);
  }
});

test('office and supply contacts are consistent', () => {
  assert.equal(count(/href="tel:\+79046238615"/g), 2);
  assert.equal(count(/href="tel:\+79146973564"/g), 2);
  assert.ok(!html.includes('Тимирязева, 31'));
  assert.ok(html.includes('Тимирязева, 27, стр. 2'));
});

test('removed certificate promotions do not leave a blank carousel slide', () => {
  assert.equal(count(/class="bulletin"/g), 2);
  assert.match(html, /id="news-counter">1 \/ 2/);
  assert.ok(!html.includes('id="certificates"'));
});

test('gallery reuses the same template and has keyboard controls', () => {
  assert.equal(count(/<template id="company-photo">/g), 1);
  assert.equal(count(/data-company-photo><\/div>/g), 2);
  assert.ok(count(/data-gallery-photo aria-label/g) >= 2);
  for (const attr of ['data-gallery-close','data-gallery-prev','data-gallery-next','data-gallery-image']) {
    assert.ok(html.includes(attr));
  }
  assert.match(app, /"ArrowLeft"/);
  assert.match(app, /"ArrowRight"/);
});

test('location has an address query and fallback map link', () => {
  const frame = html.match(/<iframe[^>]*src="([^"]+)"/)?.[1];
  assert.ok(frame);
  const marker = new URL(frame.replaceAll("&amp;", "&"));
  assert.equal(marker.searchParams.get("ll"), "132.020924,43.246955");
  assert.equal(marker.searchParams.get("pt")?.split(",").slice(0,2).join(","), marker.searchParams.get("ll"));
  assert.equal(marker.searchParams.get("z"), "17");
  assert.match(html, /href="https:\/\/yandex\.ru\/maps\/\?text=/);
});

test('unconfigured MAX links are not actionable', () => {
  assert.equal(count(/<a\b[^>]*data-max-link[^>]*hidden[^>]*>/g), 2);
  const configured = app.match(/const maxProfileUrl = "([^"]*)";/)?.[1];
  assert.notEqual(configured,undefined);
  if(configured) assert.equal(new URL(configured).protocol,'https:');
});

test('the preview remains explicitly static', () => {
  assert.match(html, /<html[^>]*\bdata-static\b/);
});
