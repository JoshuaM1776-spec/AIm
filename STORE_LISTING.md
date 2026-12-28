# Aim — Chrome Web Store listing (1.0)

Everything the Chrome Web Store submission form asks for, ready to paste, and the steps only you can do before launch. The listing describes the build as submitted: with `config.js` filled in (accounts, AI features and Aim Plus on). Chrome Web Store policy requires the listing to match what the extension does, so if you ship without accounts, use the "Free-only build" notes instead.

## Product details

**Name:** Aim (from `manifest.json`)

**Summary** (132 characters max; this is 114, and the same as the manifest's description):
> Learn on YouTube on purpose: say what you're here for, follow a plan in short lessons, and take breaks you choose.

**Category:** Education (under Productivity). If that isn't offered for your account, Workflow & Planning.

**Language:** English

**Description:**

> You came to YouTube for a reason. Aim keeps it there, and helps what you watch become something you understand.
>
> WHAT ARE YOU HERE FOR?
> YouTube's homepage becomes a calm place with one question. Search as usual, or ask the way you'd ask a librarian ("a good tutorial for building a timber frame porch"). That's your aim.
>
> STAY ON IT, WITHOUT TRYING
> While you're on your aim, Shorts, recommendations, the feeds and autoplay step aside. Videos your searches found play right away. Anything else, Aim asks whether it's part of your aim, and you can always say yes.
>
> BREAKS YOU CHOOSE
> Take a break for fifteen minutes, an hour, or one video, from a daily allowance you set. When it ends, you're back where you were.
>
> LEARNING PLANS
> Say what you want to learn (a pilot's license, the EMT course, sourdough, the Roman Republic) or add your syllabus. Aim lays out the big picture in units and writes short lessons as you go, around the time you have each week. Home shows today's lesson.
>
> LESSONS THAT ASK SOMETHING OF YOU
> Each lesson is a few steps beside the video: Watch, Read from a trusted source, Try something with your own hands, Explain it to a curious practice student, and Show it in the Final Challenge.
>
> THE WEEKLY CHALLENGE
> One real problem each week, for everyone: help a mountain village design a water system before the dry season. Reveal hints when you want them, make choices, and see how it turns out.
>
> YOUR LIBRARY AND LEARNING RECORD
> Your plans and aims on one shelf, with what's up next. The learning record shows what you did, not a score: the steps, what you tried and explained in your own words, and how each Final Challenge went. Print it or save it as a PDF.
>
> FREE, AND AIM PLUS
> Everything that keeps YouTube on purpose is free, with no account. A free account adds the librarian, learning plans and Explain it back, each within a small daily allowance. Aim Plus has room for every lesson, plus In this video, Go deeper, scenarios, Pathways and sync across computers.
>
> PRIVATE BY DESIGN
> No ads, no analytics, no tracking. What you do stays in your browser unless you use a feature that needs Aim's server, and Aim tells you which ones do. Back up, restore or erase everything in Settings.
>
> Aim is independent and not affiliated with YouTube or Google.

## Graphics

Made by `node tools/screenshots.mjs` (Aim on a stand-in YouTube page with made-up sample data, so no one else's video thumbnails or YouTube's logo appear). The pictures behind Aim are the owner's own (scenes/README.md). Files are in `site/assets/shots/`.

| Asset | Size | File | Caption idea |
|---|---|---|---|
| Store icon | 128×128 | `icons/128.png` | |
| Screenshot 1 | 1280×800 | `home.jpg` | What are you here for? |
| Screenshot 2 | 1280×800 | `lesson.jpg` | A lesson beside the video: Watch, Try, Explain, Show it |
| Screenshot 3 | 1280×800 | `plan.jpg` | A learning plan around your week |
| Screenshot 4 | 1280×800 | `weekly.jpg` | One real problem every week |
| Screenshot 5 | 1280×800 | `library.jpg` | Your plans and aims, with what's next |
| (spare) | 1280×800 | `record.jpg` | The learning record: evidence, in your words |
| Small promo tile | 440×280 | `promo-small.png` | |
| Marquee | 1400×560 | `promo-marquee.png` | |

The store allows up to 5 screenshots; `record.jpg` is the spare if you'd rather show it than the library. Rerun the script after any visual change.

## Privacy practices tab

**Single purpose:**
> Help people use YouTube on purpose and learn from it: set an aim for each visit, keep viewing on that aim, follow a learning plan in short lessons, and take deliberate, time-limited breaks.

**Permission justifications:**
- `storage`: keeps the user's aims, learning plans, learning record, saved videos and settings in the browser.
- `unlimitedStorage`: learning plans, lesson notes and the learning record grow over months of study; this keeps Chrome from refusing to save them when they pass the default 10 MB.
- `alarms`: for Aim Plus subscribers who sign in, syncs their aims and plans with their other computers every 10 minutes. Nothing else is scheduled.
- Host access to `https://www.youtube.com/*` (content scripts): shows Aim's homepage, the panel beside videos and the break controls on YouTube, and hides Shorts, recommendations and feeds while the user is on an aim. Aim runs on no other site.
- Web-accessible `signin.html`: the page a sign-in email link opens, so the user can finish signing in. It does nothing else.

**Remote code:** No. All code is in the package. Aim's server returns data (JSON), never code.

**Data usage** (build with accounts on). Tick:
- **Personally identifiable information:** the email address, used to sign in.
- **Authentication information:** the sign-in session.
- **Website content:** with features the user chooses, the titles, channels, descriptions and (In this video, with captions on) caption excerpts of YouTube videos are sent to Aim's server to answer them.
- **Web history:** for Aim Plus users who turn on sync, the videos watched for each aim are synced with their account.

Leave unticked: health, financial and payment (payment happens on Stripe's page; Aim never sees card details), personal communications, location, user activity.

Certify all three:
- not sold to third parties;
- not used or transferred for purposes unrelated to the single purpose;
- not used or transferred to determine creditworthiness or for lending.

**Privacy policy URL:** `https://<your domain>/privacy.html` (generated from PRIVACY.md by `node tools/build-site.mjs`).

**Free-only build** (both values in `config.js` empty): there are no accounts and nothing is sent except to YouTube, so leave every data category unticked. Then remove the "Learning plans", "Lessons", and "Free, and Aim Plus" parts from the description, which need an account.

## Before launch: steps only you can do

**Accounts and money**
- [ ] **Chrome Web Store developer account:** one-time US$5 fee; verify the contact email.
- [ ] **Stripe:** create the Aim Plus product and a recurring price; deploy the `stripe-webhook` function (with JWT verification off) and add a Stripe webhook endpoint pointing at it (`https://<project>.supabase.co/functions/v1/stripe-webhook`) for the subscription events; then set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PLUS` and `STRIPE_WEBHOOK_SECRET` in Supabase → Edge Functions → Secrets. Try it all in Stripe's test mode first.
- [ ] **Decide the price**, and put it in `site/config.js` (`plusPrice`).

**Names and places**
- [ ] **A domain** for the website. Publish the `site/` folder (site/README.md has free hosts).
- [ ] **Contact email:** replace `[contact email]` in PRIVACY.md and TERMS.md, and set `contactEmail` in `site/config.js`. Then `node tools/build-site.mjs`.
- [ ] **TERMS.md placeholders:** `[publisher's legal name]`, `[state or country]` and `[place]`. Have a lawyer read the terms and privacy policy before you charge money; these drafts are a solid start, not legal advice.
- [ ] **In the extension's `config.js`:** set `AIM_ABOUT.siteUrl` (so the goodbye page opens when someone removes Aim, and Help links to the site) and `supportEmail` (Help's Contact card).
- [ ] **Trademark search** for "Aim" in software and education (USPTO classes 9 and 41), since other products use the word.

**The server**
- [ ] **Redeploy the `ai` function** (`supabase functions deploy ai`, or paste `supabase/functions/ai-dashboard.ts` in the dashboard). 1.0's sync accepts learning plans; older servers make Aim skip plans and retry daily.
- [ ] After the store assigns Aim's ID: add `chrome-extension://<store ID>/**` to Supabase → Authentication → URL Configuration → Redirect URLs, and add the ID to the `AIM_EXTENSION_ORIGINS` secret.

**The package**
- [ ] `node tools/build-release.mjs` runs every check and writes `dist/aim-<version>.zip`: no `key`, no tests, server, tools, website or docs. Upload that file.
- [ ] Run TESTING.md's manual checks once on real YouTube (light and dark, wide and narrow windows), signed out and signed in.
- [ ] After approval: set `storeUrl` and `preview: false` in `site/config.js`, rebuild, and publish the site.
