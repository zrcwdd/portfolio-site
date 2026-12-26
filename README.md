# Ibrahim Ismail — selected work

My portfolio: one page, live at **[mywafito.com/work](https://mywafito.com/work)**.

## What is on the page

- **Opening.** The headline "Solutions built to fit your needs." and five tiles that jump to the projects below.
- **Sahal Global Solutions** — client project, delivered. Brand, website and digital setup for an Omani logistics company: screens of sahalgs.com with a day and night dial, and the steps the brand went through.
- **«لماذا يربح السامّون؟»** — my own product, live. An Arabic ebook and short-form video campaign, with five episodes that play on the page and a link to the [case study](https://github.com/zrcwdd/arabic-reels-pipeline).
- **MailTrace** — hackathon project. An AI agent that diagnoses email delivery problems from live DNS records, built by an AI coding agent to my specification. [Source](https://github.com/zrcwdd/MailTrace).
- **Rain Breeze** — website in English, Arabic and Somali for a logistics company in Salalah. A seam you can drag compares the English and Arabic versions.
- **Shipment dashboard** — my contribution to operational data and reporting.
- **About and contact.** The form opens your own mail app with the message filled in. Nothing is sent from a server.

Every project shows what kind of work it was and its status.

## How it is built

- Plain HTML, CSS and JavaScript. No build step, no packages, nothing loaded from other sites.
- All movement runs on one JavaScript frame loop, on purpose: CSS animations stuttered in Safari on the Mac while the page scrolled.
- `site.js` runs everywhere, `phone.js` and `phone.css` up to 959 px wide, `wide.js` and `wide.css` from 960 px.
- With "reduce motion" on, the page stands still and everything still shows.

## Files

```
new-page/work.html       the page
new-page/work/           its stylesheets, scripts, images, fonts and videos
new-page/START-HERE.md   how it goes into the live site, and what not to break
tools/sync-to-site.mjs   copies new-page/ into the live site folder
```

The page is one route on the existing mywafito.com, not a site of its own.
`npm run sync:site` shows what it would copy, and `npm run sync:site -- --write`
copies it. The script refuses to run unless it recognises the live site folder.

`src/` and the other Astro files are the source of the previous version of the
page. They are kept for reference and are no longer what is live.

## Running it

Every path in the page starts with `/work/`, so serve `new-page/` as the site root:

```bash
npx wrangler pages dev new-page
```

Then open `/work` on the address it prints.

## Licence

The **source code** is MIT licensed (see [`LICENSE`](LICENSE)). Everything else is
**not licensed for reuse**: the written copy, the WafiTo, Sahal and Rain Breeze
names, logos, designs and website text, the photographs, the screenshots and the
videos belong to their owners, and are here only so the project builds and reads
as what it is. Fonts carry their own licences.
