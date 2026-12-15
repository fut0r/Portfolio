const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { load } = require('cheerio');
const { root, read, build } = require('./blog');

const files = fs.readdirSync(root).filter(file => file.endsWith('.html'));

test('the post lists are current', () => build({}, true));

test('published pages have working local links and one translation per post', () => {
  const pages = new Map(files.map(file => [file, load(read(file), { scriptingEnabled: false })]));
  for (const [file, $] of pages) {
    const ids = $('[id]').map((_, el) => el.attribs.id).get();
    assert.equal(new Set(ids).size, ids.length, `Duplicate id in ${file}`);

    $('[href], [src]').each((_, el) => {
      const url = new URL(el.attribs.href || el.attribs.src, 'https://local.test/' + file);
      if (url.origin !== 'https://local.test') return;
      const target = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
      assert.ok(fs.existsSync(path.join(root, target)), `${file} links to missing ${target}`);
      if (url.hash) assert.ok(pages.get(target)(url.hash).length, `${file} has broken link ${url.href}`);
    });

    if (!$('.blog-main').length) continue;
    assert.equal($('.construction-notice').length, 1, file);
    assert.equal($('.post-menu [aria-current]').attr('href'), file);
    assert.equal($('.blog-sidebar [aria-current]').attr('href'), file);
    const other = $('#language-popup a:not([aria-current])').attr('href');
    assert.equal(pages.get(other)('#language-popup a:not([aria-current])').attr('href'), file);
    const body = $('.blog-main article').clone().children('header').remove().end();
    assert.ok(body.text().trim() || body.find('img, video, audio').length, `Empty post: ${file}`);
  }
});

test('adding and removing a bilingual post updates every list without overwriting existing posts', t => {
  const parent = path.join(root, 'node_modules');
  const dir = fs.mkdtempSync(path.join(parent, '.blog-test-'));
  t.after(() => {
    if (path.dirname(dir) === parent && path.basename(dir).startsWith('.blog-test-')) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  const copy = file => path.join(dir, file);
  const content = file => fs.readFileSync(copy(file), 'utf8');
  fs.mkdirSync(copy('scripts'));
  for (const file of [...files, 'CNAME', 'llms.txt', 'sitemap.xml', 'scripts/blog.js', 'scripts/new-post.js']) {
    fs.copyFileSync(path.join(root, file), copy(file));
  }
  const run = (...args) => spawnSync(process.execPath, args, { cwd: dir, encoding: 'utf8' });
  const titles = { en: 'A & B <notes>', ar: 'ملاحظات عن الويب' };
  const create = () => run('scripts/new-post.js', 'sample-post', titles.en, titles.ar);
  const result = create();
  assert.equal(result.status, 0, result.stderr);
  assert.notEqual(create().status, 0, 'Existing files must be protected');
  const pair = ['sample-post.html', 'sample-post-ar.html'];
  for (const file of [...files, ...pair]) {
    const $ = load(content(file));
    if (!$('#navigation').length) continue;
    const lang = $('html').attr('lang');
    const href = pair[lang === 'ar' ? 1 : 0];
    const selector = `a[href="${href}"]`;
    assert.equal($('.post-menu').find(selector).text(), titles[lang]);
    if ($('.journal').length) assert.equal($('.journal').find(selector).text().trim(), titles[lang]);
    if ($('.blog-main').length) assert.equal($('.blog-sidebar').find(selector).text(), titles[lang]);
  }
  for (const file of pair) {
    assert.ok(content('sitemap.xml').includes(file));
    assert.ok(content('llms.txt').includes(file));
    assert.equal(load(content(file))('.construction-notice').length, 1);
  }
  fs.unlinkSync(copy(pair[0]));
  const before = content('index.html');
  assert.notEqual(run('scripts/blog.js').status, 0, 'Incomplete pairs must be reported');
  assert.equal(content('index.html'), before);
  fs.unlinkSync(copy(pair[1]));
  assert.equal(run('scripts/blog.js').status, 0);
  for (const file of [...files, 'sitemap.xml', 'llms.txt']) assert.equal(content(file), read(file), file);
});
