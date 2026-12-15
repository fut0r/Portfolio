const fs = require('node:fs');
const path = require('node:path');
const { load } = require('cheerio');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const origin = 'https://' + read('CNAME').trim() + '/';
const tagline = {
  en: 'Doing bunch of different things in this space',
  ar: 'أعمل على أشياء مختلفة في هذه المساحة'
};

function escape(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

// Patch only the generated parts. Keep the author's HTML and indentation intact.
function page(file, source) {
  const $ = load(source, { sourceCodeLocationInfo: true, scriptingEnabled: false });
  const lang = $('html').attr('lang');
  const edits = [];

  function set(selector, value, attr) {
    const element = $(selector);
    if (element.length !== 1) throw Error(`${file} needs one ${selector}`);
    const loc = element[0].sourceCodeLocation;
    if (attr) {
      if (element.attr(attr) === value) return;
      const pos = loc.attrs[attr];
      edits.push([pos.startOffset, pos.endOffset, `${attr}="${escape(value)}"`]);
    } else {
      edits.push([loc.startTag.endOffset, loc.endTag.startOffset, value]);
    }
  }

  function afterArticle(notice) {
    const end = $('.blog-main > article')[0].sourceCodeLocation.endOffset;
    edits.push([end, end, '\n          ' + notice]);
  }

  function render() {
    let html = source;
    for (const [start, end, value] of edits.sort((a, b) => b[0] - a[0])) {
      html = html.slice(0, start) + value + html.slice(end);
    }
    return html;
  }

  return { $, file, lang, source, set, afterArticle, render };
}

function postInfo(page) {
  const { $, file, lang } = page;
  const slug = file.replace(/(-ar)?\.html$/, '');
  if (!['en', 'ar'].includes(lang) || !/^[a-z0-9][a-z0-9_-]*$/i.test(slug) || file !== filename(slug, lang)) {
    throw Error(`Check the name and language of ${file}. Use name.html and name-ar.html.`);
  }
  const title = $('.blog-post-title').text().trim().replace(/\s+/g, ' ');
  if (!title) throw Error(`${file} has no article title.`);
  const date = $('.blog-post-meta time').attr('datetime') || '';
  if (date && !Number.isFinite(Date.parse(date))) throw Error(`Invalid date in ${file}`);
  if ($('.blog-main > article').length !== 1) throw Error(`Expected one article in ${file}`);
  const image = $('.blog-main article img').first();
  const src = image.attr('src');
  const logo = image.hasClass('post-logo');
  return { slug, lang, title, date, file, src, logo };
}

function filename(slug, lang) {
  return slug + (lang === 'ar' ? '-ar.html' : '.html');
}

function links(posts, current, menu) {
  const indent = menu ? '                ' : '              ';
  const items = posts.map(({ file, title }) => {
    const active = file === current;
    const li = menu && active ? ' class="active"' : '';
    const aria = active ? ' aria-current="page"' : '';
    return `${indent}<li${li}><a href="${file}"${aria}>${escape(title)}</a></li>`;
  });
  return '\n' + items.join('\n') + '\n' + indent.slice(2);
}

function preview({ file, title, src, lang, logo }) {
  const arrow = lang === 'ar' ? 'left' : 'right';
  const thumbnail = !src || src === 'assets/blog/typewriter.jpg'
    ? `<picture class="img-thumbnail">
                    <source type="image/webp" srcset="assets/blog/typewriter-540.webp">
                    <img src="assets/blog/typewriter.jpg" width="102" height="73" alt="" loading="lazy">
                  </picture>`
    : `<span class="img-thumbnail">
                    <img${logo ? ' class="post-logo"' : ''} src="${escape(src)}" width="${logo ? 73 : 102}" height="73" alt="" loading="lazy">
                  </span>`;
  return `              <h3>
                <a href="${file}" class="journal-link">
                  ${thumbnail}
                  <span>${escape(title)}</span>
                  <span class="glyphicon glyphicon-chevron-${arrow}" aria-hidden="true"></span>
                </a>
              </h3>`;
}

function updateArticle({ $, set, lang }, post) {
  const { slug, title, file, date } = post;
  const en = filename(slug, 'en');
  const ar = filename(slug, 'ar');
  const fullTitle = title + (lang === 'ar' ? ' — زياد محمد' : ' — Zyad Mohamed');

  set('.blog-description', tagline[lang]);
  set('#language-popup [lang="en"]', en, 'href');
  set('#language-popup [lang="ar"]', ar, 'href');
  set('.tools noscript a', lang === 'ar' ? en : ar, 'href');
  set('link[rel="canonical"]', origin + file, 'href');
  set('meta[property="og:url"]', origin + file, 'content');
  for (const code of ['en', 'ar', 'x-default']) {
    set(`link[hreflang="${code}"]`, origin + (code === 'ar' ? ar : en), 'href');
  }
  set('title', escape(fullTitle));
  set('meta[property="og:title"]', fullTitle, 'content');
  set('meta[name="twitter:title"]', fullTitle, 'content');

  const schema = 'script[type="application/ld+json"]';
  const data = JSON.parse($(schema).text());
  const article = data['@graph'].find(item => item['@type'] === 'BlogPosting');
  article.url = origin + file;
  article.name = fullTitle;
  article.headline = title;
  if (date) article.datePublished = date;
  else delete article.datePublished;

  // Use the opening paragraph for pages made with the new-post command.
  const description = $('meta[name="description"]');
  if (description.is('[data-from-post]')) {
    const lead = $('.blog-main article > p').first().text().trim().replace(/\s+/g, ' ');
    set('meta[name="description"]', lead || title, 'content');
    set('meta[property="og:description"]', lead || title, 'content');
    set('meta[name="twitter:description"]', lead || title, 'content');
    article.description = lead || title;
  }
  const json = JSON.stringify(data, null, 2).replaceAll('<', '\\u003c');
  set(schema, '\n      ' + json.replaceAll('\n', '\n      ') + '\n    ');
}

function build(extra = {}, check = false) {
  const files = fs.readdirSync(root).filter(file => file.endsWith('.html'));
  const pages = files.concat(Object.keys(extra)).map(file => page(file, extra[file] ?? read(file)));
  const pairs = new Map();
  for (const p of pages) {
    if (!p.$('.blog-main').length) continue;
    const post = postInfo(p);
    if (!pairs.has(post.slug)) pairs.set(post.slug, {});
    pairs.get(post.slug)[post.lang] = post;
    p.post = post;
  }

  for (const [slug, pair] of pairs) {
    if (!pair.en || !pair.ar) throw Error(`Missing ${filename(slug, pair.en ? 'ar' : 'en')}. Add the translation to update both lists.`);
  }
  const posts = [...pairs.values()].sort((a, b) =>
    (Date.parse(b.en.date) || 0) - (Date.parse(a.en.date) || 0) || a.en.slug.localeCompare(b.en.slug));

  const output = new Map();
  for (const p of pages) {
    const { $, lang, file, set } = p;
    if (!$('#navigation').length && !p.post) continue;
    const local = posts.map(pair => pair[lang]);
    set('.post-menu', links(local, file, true));
    if ($('.journal').length) {
      const heading = $.html($('.journal > h2'));
      set('.journal', '\n              ' + heading + '\n' + local.map(preview).join('\n') + '\n            ');
    }
    if (p.post) {
      set('nav.sidebar-module ul', links(local, file, false));
      if (!$('.construction-notice').length) {
        const welcome = pairs.get('blog')?.[lang];
        const template = pages.find(item => item.post === welcome);
        const notice = template?.$('.construction-notice');
        if (!notice?.length) throw Error('The Welcome post is missing its construction notice.');
        p.afterArticle(notice.toString());
      }
      updateArticle(p, p.post);
    }
    output.set(file, p.render());
  }

  const all = posts.flatMap(pair => [pair.en, pair.ar]);
  const urls = ['', 'arabic.html', ...all.map(p => p.file), 'privacy.html', 'privacy-ar.html'];
  output.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url><loc>${origin}${url}</loc></url>`).join('\n')}
</urlset>
`);
  const writing = all.map(p => `- [${p.title.replace(/[[\]]/g, '\\$&')}](${origin}${p.file})`).join('\n');
  output.set('llms.txt', read('llms.txt').replace(/## Writing\r?\n[\s\S]*?(?=\r?\n## Privacy)/, () => `## Writing\n${writing}\n`));

  // A save in the editor may have happened while the watcher was reading the pages.
  for (const p of pages) {
    if (!extra[p.file] && read(p.file) !== p.source) throw Error(`File changed during build: ${p.file}`);
  }
  for (const [file, html] of output) {
    if (!extra[file] && read(file) === html) continue;
    if (check) throw Error(`Outdated ${file}. Run npm run build.`);
    fs.writeFileSync(path.join(root, file), html, { flag: extra[file] ? 'wx' : 'w' });
    console.log('Updated ' + file);
  }
}

module.exports = { root, read, build, filename, escape };

if (require.main === module) {
  const watching = process.argv.includes('--watch');
  function refresh() {
    try {
      build();
    } catch (error) {
      console.error(error.message);
      if (!watching) process.exitCode = 1;
    }
  }

  refresh();
  if (watching) {
    console.log('Watching for blog edits. Press Ctrl+C to stop.');
    let timer;
    fs.watch(root, (event, file) => {
      if (!file?.endsWith('.html')) return;
      clearTimeout(timer);
      timer = setTimeout(refresh, 400);
    });
  }
}
