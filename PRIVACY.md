# Aim — Privacy Policy

_Last updated: December 2026. Applies to the Aim browser extension and its website._

**The short version:**

- What you do with Aim is kept **in your browser**, on your computer: your aims, learning plans, notes, learning record and settings.
- **Without an account,** Aim talks only to YouTube (the site you're already on) and, for the Weekly Challenge, to Aim's server, sending only the date.
- **With an account** (free or Aim Plus), a feature that needs AI sends what that feature needs, when you use it, to Aim's server and on to Anthropic's Claude. It isn't kept there, apart from the few things listed under [What Aim's server keeps](#what-aims-server-keeps).
- No ads, no analytics, no tracking across sites. We never sell your data, and it's never used to train AI.

## What Aim keeps in your browser

Aim keeps the following in your browser's extension storage (`chrome.storage.local`) on your computer:

- **Your aims:** what you searched or typed, when, any time limit you set, the searches you made for it and the videos they found, the videos you watched (ID, title, channel, how long), how it ended, and your notes.
- **Your learning plans:** each interest and the goal behind it, any syllabus or study guide text you add, your week (how much time, which days), the plan's units and lessons, and each lesson's steps: done or skipped, the line you wrote on how a Try went, and your answer to the Final Challenge with how it went.
- **What you explained:** the ideas you put in your own words to the librarian or a practice student, and when to ask about each again.
- **The Weekly Challenge:** how you're playing this week's story (your answers, choices, reasoning and which hints you opened).
- **Time on YouTube** per day (on aims, on breaks, in total) for the last 14 days, and your breaks.
- **Your settings,** **saved-for-later videos,** and **how you sorted channels** (Learn from, For breaks, Keep out).
- **Your YouTube subscriptions,** only if you ask Aim to read them (Settings → Your channels): each channel's name, address and picture, read from YouTube's own page in your YouTube tab. Nothing about your actual subscriptions changes.
- **Your references,** only if you add them: the text of protocols or course documents you upload or paste. Files are read in your browser; only their text is kept.
- **Pathways,** only if you turn it on (Aim Plus): your answers to "Want more of this?", your reflections and the careers you're exploring. Turning it off deletes them.
- **History** of your last 200 aims and breaks.

This stays on your computer unless a feature below sends part of it. **Settings → Your data** lets you download all of it as one file, restore it, or erase it.

## Without an account

Aim makes these requests, and no others:

- **To YouTube, from your YouTube tab,** as YouTube's own page would: a video's title and channel (YouTube's public "oEmbed" address), YouTube's search results for the words of a lesson step or a suggested video, and the public video lists of the channels for the topics you picked (Explore and Learn something). They contain the video's address or the search words, nothing else.
- **Thumbnails** from YouTube's image server (`i.ytimg.com`), the same images YouTube shows.
- **The Weekly Challenge:** Aim asks its server for this week's story and its picture, sending only the date. The story is the same for everyone; how you play it stays in your browser.
- **Read steps** open a search in a new tab (Wikipedia's own search, or a search of one trusted site on DuckDuckGo) for the words the step names, only when you click one. Aim adds nothing about you.

Aim switches YouTube's autoplay setting off while you're on an aim, and back on afterwards if Aim was the one that switched it off. It changes no other YouTube setting.

## With an account (optional)

Signing in (Settings → Your account) is optional. Aim works without it.

- **Your email address** goes to Aim's account service (Supabase, our hosting provider) to send you a sign-in link or code and to identify your account. We don't use it for marketing.
- **The sign-in session** is kept in the extension's own storage on your computer, where web pages can't read it. **Signing out** ends it on this computer and on the server.

When you use a feature that needs AI, Aim sends what that feature needs to Aim's server, which sends it to Anthropic's Claude API for the answer and passes the answer back. Under Anthropic's commercial terms, this content isn't used to train their models. The server keeps only a usage record (time, feature, model, amount of text), to apply fair-use limits. What each feature sends:

| Feature | Who | What it sends |
|---|---|---|
| **The librarian** (a request typed into Aim's search box) | Any account | Your request, the current aim's name, its recent searches, the titles of videos you watched for it and the librarian's earlier replies. On the results page, also the titles, channels and descriptions of the results YouTube showed you, and the channels you marked Learn from. |
| **Talking it through,** **Explain** steps and **the Final Challenge** | Any account (free: one conversation a day) | The aim's name, its searches, the titles and channels of the videos you watched with roughly how long, your notes, the lesson's steps you did with your line on how a Try went, and the conversation so far. With Aim Plus and **Let the librarian read captions** on (off until you turn it on), also excerpts of the captions of the two or three videos you watched longest. Never a video's audio. |
| **Guess first** | Any account | The part you watched and the guess you made before it, with what a conversation sends. |
| **Spaced review** (Try it) | Any account | One idea you explained (its name, a short line, how long ago) and your answer. |
| **Learning plans** (drafting one, and its next lessons) | Any account (free: a smaller daily allowance) | The interest, its goal, your level, any syllabus text you added, and when continuing, the plan's units, the titles of lessons you've done with how they went, and gaps still open. |
| **Where could this take me?** | Any account | The subject you asked about. |
| **Suggest better groups** (your channels) | Any account | The names of the channels you subscribe to, and the reasons you picked for using YouTube. |
| **The Weekly Challenge's narrator** | Any account | This week's date, the chapter, what you asked or chose and the reasoning you wrote. |
| **Explain it back** (a practice student, TeachBack) | Aim Plus | The topic, any notes you paste, the questions and your answers. |
| **In this video** | Aim Plus | The video's title, channel, description and chapters, and your aim's name; with captions on, excerpts of its captions. |
| **Go deeper** and **scenarios** | Aim Plus | The aim's name, what you're going deeper into and the levels so far; for a scenario, its topic, your level and region, and the passages it needs from the references you chose (at most about 16,000 characters). |
| **Pathways** | Aim Plus, off until you turn it on | The topics and answers you gave to "Want more of this?" (never your watch history), the stage you chose, and the career you're exploring. Never your gender, background, family, income or location. |

**Answer aloud** (optional) uses Chrome's own speech recognition, which Chrome runs on Google's servers, to turn what you say into text in the answer box. Aim never records or keeps audio, and nothing happens unless you press the button.

**Sync across computers** (Aim Plus, off until you turn it on in Settings → Aim Plus) keeps a copy of your aims, learning plans, saved videos, settings and channel rules on Aim's server with your account, so every browser where you sign in and turn it on has them. Time per day, breaks and Pathways stay in each browser. **Remove synced copy from Aim's server** deletes the copy right away and turns sync off.

**Paying for Aim Plus** happens on Stripe's pages; Aim never sees your card.

## What Aim's server keeps

| What | Why | Until |
|---|---|---|
| Your email, your plan (Free or Plus) and when you joined | Your account | You delete your account |
| Usage records: time, feature, model, amount of text | Fair-use limits | You delete your account |
| Explain it back (TeachBack): the topic, the questions, your answers and the results | So you can come back to them | You delete your account |
| The synced copy, if you turn sync on | Your other computers | You remove it, or delete your account |
| Your Stripe customer ID, and your subscription's status and renewal date | Your plan | You delete your account (which also cancels the subscription) |

Nothing else you send to a feature is stored. **Download my data** (Settings → Aim Plus) gives you everything the server keeps for your account. **Delete account** (same place) deletes it all, right away. Records that Supabase, Anthropic or Stripe keep under their own terms (for example, to prevent abuse) follow those terms.

**Aim Homeschool** (a pilot, paused): families who joined the pilot have their family's plan, students' first names and levels, curriculum files and progress kept with the parent's account, used only for that family, never to train AI, and deleted with the account. Students in the pilot had no email or password; their browser was connected with a one-time code.

## Who processes data

- **Supabase:** hosting for Aim's server, database and sign-in.
- **Anthropic:** the AI (Claude) behind the features above.
- **Stripe:** payments for Aim Plus.
- **Google:** Chrome's speech recognition, only if you use Answer aloud. Your use of YouTube stays subject to YouTube's and Google's own policies.

## Permissions

- **Storage** and **unlimited storage:** to keep the data above on your computer (long reference documents need the room). It sends nothing anywhere.
- **Alarms:** for timers, such as when a break ends.
- **Access to www.youtube.com:** to show Aim on YouTube and keep distractions out of the way. Aim runs on no other site.

## Your choices

- **Settings → Your data:** download a backup, restore one, or erase everything Aim keeps in this browser.
- **Clear history** in Aim's toolbar popup deletes your history of aims and breaks.
- **Removing the extension** deletes everything Aim kept in your browser. If you set a website for Aim, its goodbye page opens; it learns nothing about you.
- With an account: **Download my data**, **Remove synced copy** and **Delete account**, under Settings → Aim Plus.

## Children

Aim without an account collects no personal information from anyone. Accounts are for people aged 13 and over (or the minimum age in their country); a parent or guardian can set Aim up for a younger child without an account.

## Changes

If Aim adds a feature that sends data anywhere else, this policy will be updated before it ships, and the feature will be something you choose to use.

## Contact

Questions about privacy: [contact email]

Aim is not affiliated with, endorsed by or sponsored by YouTube or Google.
