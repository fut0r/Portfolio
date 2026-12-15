# Writing a post

Run these commands from the folder containing `package.json`. On a fresh checkout use Node.js 22 or 24 and run `npm ci` once.

```sh
npm run post -- my-post "English title" "عنوان التدوينة"
```

This creates `my-post.html` and `my-post-ar.html` with the date, language links, sidebar and construction notice. Pick a different filename for each post. The command leaves existing files alone.

Write each article in its own file, starting at the empty `<p></p>` below the byline. The heading supplies the link text. The first paragraph supplies the page description. The homepage uses the first article image, or the typewriter photo if there isn’t one.

Run `npm run watch` while editing to refresh the lists on save. You can also copy an existing pair of pages into the same folder. Keep the `name.html` and `name-ar.html` pattern, set the titles and dates, and check any custom descriptions and sharing images. Both files must exist before the lists update.

Before uploading, run both commands.

```sh
npm run build
npm test
```

Upload the updated HTML files, assets, `sitemap.xml` and `llms.txt` together. The host serves static files. It does not run the build or translate article text.
