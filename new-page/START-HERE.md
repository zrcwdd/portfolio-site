# New portfolio page for mywafito.com/work

This folder holds the finished new version of Ibrahim's portfolio page. It replaces one page, `/work`, and nothing else.

```
new-page/
  work.html      the page
  work/          everything it loads: 4 stylesheets, 3 scripts, img, fonts, video
```

It is plain HTML, CSS and JavaScript. No build step, no packages, nothing loaded from other sites.

## Rules

1. **Nothing goes live without Ibrahim's yes, in his own words, after he has seen it running locally.** This handoff is not that yes.
2. **Back up first.** Keep a dated copy of the current `/work` page and its files, outside the folder that gets uploaded, and check that it opens.
3. **Only `/work` changes.** The Khutwa, WafiTo and book pages (`/`, `/khutwa`, `/wtpw`, `/demo` and the rest) stay byte for byte as they are.
4. **Don't redesign, reword or tidy the page.** Ibrahim approved it as it is.

## Where the files go

The public GitHub project says the live setup works like this. Check that it is still true before relying on it:

- The page is served at `/work`, without a trailing slash, from a flat `work.html` beside the other pages. Its files sit in `work/` next to it. A `work/index.html` would make Cloudflare redirect `/work` to `/work/`, so don't use one.
- Every path in `work.html` starts with `/work/`, so it only works when served from the root of the site. Opening the file by double click shows a bare page. That is expected.
- The site goes to Cloudflare Pages as a direct upload of the whole site folder with wrangler.

So: `work.html` replaces the old `work.html`, and `work/` replaces the old `work/`. First check whether any other page, `sitemap.xml` or a script uses a file from the old `work/` folder, and keep those files.

`functions/work/` (the unused form endpoint), `_headers`, `sitemap.xml` and `robots.txt` stay as they are.

## Three things that can go wrong

**1. The old page coming back.** The portfolio project is an Astro project that builds the old page. Its `npm run sync:site -- --write` deletes `work/` and writes the old page there again. Don't run it as it is. Once the new page is in place, make the project use it as its source (for example, keep `new-page/` in the project and point the sync script at it, with its safety checks kept), so a later build can't undo this. Tell Ibrahim what you changed.

**2. Old copies of the other pages going live.** An upload replaces the whole site. The other pages were redesigned in late December 2026, and an older site folder may still hold their old versions. Before any upload, compare every page and file in the folder with what is live now. If anything outside `/work` differs, stop and show Ibrahim.

**3. Long caching.** `/work/img/*` and `/work/fonts/*` may be cached for a year. The three pictures that share a name and place with old ones (`wafito-mark.png`, `rainbreeze-logo.png`, `og.png`) are identical to them. If you ever change a picture, give it a new name. The stylesheets and scripts carry `?v=20261226`; raise it when one of them changes.

## How the page works, so nobody breaks it

- **All movement runs on one JavaScript frame loop, on purpose.** Mac Safari stutters when CSS animations and transitions run while the page scrolls. Ibrahim saw that on his Mac, and moving everything onto the loop fixed it. Don't turn it into CSS animations, a library or anything else.
- `site.js` runs everywhere. `phone.js` and `phone.css` are for screens up to 959 px, `wide.js` and `wide.css` from 960 px.
- With "reduce motion" on, the page stands still and everything still shows.
- The form opens the visitor's own mail app with the message filled in, to contact@mywafito.com. Nothing is sent from the server.
- Pressing and holding, or hovering, on the tile with the crane for about 60 seconds shows a mango. That is a hidden joke, not a bug.
- Sections other pages can link to: `#work`, `#r-03` (book), `#reels`, `#mailtrace`, `#seam` (Rain Breeze), `#more` (dashboard), `#who`, `#contact`. The old `#morph` and `#stack` are gone.

## What changed in the head

Title, share tags, search data and icons are the old page's. One thing differs: the description lost its last sentence, "Three working exhibits, and the real status on every project.", because the new page no longer has those exhibits. If the live page's head holds anything that isn't here, such as an analytics tag, add it and tell Ibrahim.

## Check before asking for his yes

Serve the whole site folder from its root, so that `/work` answers with `work.html`. `npx wrangler pages dev <site folder>` does that.

- [ ] 320, 390, 768, 1024, 1440 and 1920 px wide: nothing cut off or overlapping.
- [ ] No sideways scroll: after `window.scrollTo(400, 0)`, `window.scrollX` is 0, on phone and desktop width.
- [ ] No missing files and no errors in the console, after scrolling to the very bottom.
- [ ] The videos play. Safari needs a server that answers range requests.
- [ ] The five tiles under the headline go to the reels, the Sahal project, the Sahal website screens, Rain Breeze and MailTrace. The menus go to their sections.
- [ ] Links from this page: `/` (twice), sahalgs.com, both GitHub projects, WhatsApp, the Kanz profile, the email address.
- [ ] Links to this page from the rest of the site still land right.
- [ ] The site's security rules (Content-Security-Policy in `_headers`) block nothing on this page.
- [ ] Safari on the Mac while scrolling, and an iPhone if one is at hand.

The page passed code checks, and an earlier session looked at it in a WebKit test browser at phone and desktop size. These final files, with their `/work/` paths, have not been opened in a real browser yet.
