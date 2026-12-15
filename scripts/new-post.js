const fs = require('node:fs');
const path = require('node:path');
const { root, read, build, filename, escape } = require('./blog');

function create(slug, english, arabic) {
  if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.endsWith('-ar') || !english?.trim() || !arabic?.trim()) {
    throw Error('Usage: npm run post -- my-post "English title" "العنوان بالعربية"');
  }

  const pages = {};
  const today = new Date();
  for (const lang of ['en', 'ar']) {
    const file = filename(slug, lang);
    if (fs.existsSync(path.join(root, file))) throw Error(`${file} already exists.`);
    const ar = lang === 'ar';
    const title = escape((ar ? arabic : english).trim());
    const date = today.toLocaleDateString(ar ? 'ar-EG' : 'en-US', { dateStyle: 'long' });
    const author = ar
      ? 'بقلم <a href="arabic.html#about" rel="author">زياد محمد</a>'
      : 'by <a href="index.html#about" rel="author">Zyad Mohamed</a>';
    const article = `<article id="post-${slug}">
            <header>
              <h2 class="blog-post-title">${title}</h2>
              <p class="blog-post-meta"><time datetime="${today.toISOString()}">${date}</time> ${author}</p>
            </header>
            <p></p>
          </article>`;

    // The Welcome pages already have the localized header, notice and footer.
    const template = read(filename('blog', lang));
    const start = template.indexOf('<article id="welcome">');
    const end = template.indexOf('</article>', start);
    if (start < 0 || end < 0) throw Error('Missing Welcome article in the blog layout.');
    pages[file] = (template.slice(0, start) + article + template.slice(end + '</article>'.length))
      .replace('<meta name="description"', '<meta name="description" data-from-post');
  }
  build(pages);
  console.log('Write the articles in the new files, starting with the empty <p> below the title.');
}

try {
  create(...process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
