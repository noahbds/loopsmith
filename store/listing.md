# Chrome Web Store listing

Everything to paste into the developer dashboard. Images are in this folder.

## Store listing tab

**Description** (paste as is)

```
Loop any part of a song or video, as many times as you want, then move on.

Loopsmith adds an A-B repeat to the players you already use. Mark a start and an end, choose how many times the section plays (or forever), and let it run without reaching for the mouse.

It is made for two things: practising (a guitar riff, the hard part of a song, a dance move, a language lesson) and keeping your favourite part of a song on repeat.

WHAT YOU CAN DO
• Set the start and end by dragging the A and B handles, typing a time (1:23, 90s, 1m30s), or grabbing the current position.
• Choose how many times a section plays, from 1 to 999, or forever.
• Add several loops on the same video or track, even overlapping or nested ones. Switch a loop off without deleting it.
• Decide what happens between loops (play on, or jump straight to the next one) and after the last one (play on, pause, play them all again, or go on to the next track or video).
• The loop button sits in the site's own player controls, next to its other buttons, and your loops show on the site's own progress bar.
• Start in one click: loop the whole video or track, or 30 seconds from where you are.
• Your loops are saved and come back when you return. Browse, search, export and import your saved loops from the toolbar popup, or share a link carrying your loops (#loopsmith=…).
• Loops inside other loops wait for their turn. Skip to the next or previous loop, skip a repetition, or jump to any loop.
• Zoom the slider with the mouse wheel, snap loops to each other or to video chapters, step a loop ahead or halve/double its length, or tap a key while playing to mark sections.
• Keyboard shortcuts (all remappable in the popup, plus optional browser-wide shortcuts): Shift+A / Shift+B set the start / end to now, Shift+S plays the loop, Shift+R turns looping on or off, Shift+] and Shift+[ go to the next or previous loop, Shift+M taps out sections while it plays.
• In your language: English, French, German, Spanish, Brazilian Portuguese, Japanese and Korean. Loopsmith follows your browser's language.

WHERE IT WORKS
Loopsmith works out of the box on YouTube and on the major music and video streaming sites. On any other website with a video or audio player—or on local MP3/MP4 files—click the Loopsmith icon and choose "Turn on for this site": it only runs where you allow it.

PRIVATE BY DESIGN
• No account, no tracking, no analytics, no ads.
• Loopsmith never sends anything anywhere: your loops are stored in your browser only.
• It only asks for access to other websites when you turn it on for them, one site at a time.

Live streams can't be looped, since there is nothing to go back to. Loopsmith is not affiliated with any of the sites it works on.
```

**Category:** Outils (Tools). Alternative if you prefer to reach learners: Éducation.

**Langue:** Anglais (English) as the default. The interface is also in French, German, Spanish,
Brazilian Portuguese, Japanese and Korean: add those languages in the dashboard's language menu
and paste the matching description from [listing-translations.md](listing-translations.md). The
name and summary come from the extension itself (`src/_locales`).

**Icône du magasin:** `store-icon-128.png` (96 px artwork with 16 px transparent margin, as Google asks).

**Captures d'écran:** `screenshot-1-youtube.png`, `screenshot-2-bandcamp.png`, `screenshot-3-any-site.png` (1280 × 800, PNG without alpha).

**Petite image promotionnelle:** `promo-small-440x280.png`

**Image promotionnelle en haut de la page (marquee):** `promo-marquee-1400x560.png`

**Vidéo promotionnelle:** leave empty (optional).

**URL officielle:** leave empty (only for a website you own and verified in Search Console).

**URL de la page d'accueil:** `https://github.com/noahbds/loopsmith`

**URL de l'assistance:** `https://github.com/noahbds/loopsmith/issues`

**Contenu réservé aux adultes:** No.

## Privacy practices tab ("Pratiques de confidentialité")

**Single purpose**

```
Loopsmith repeats a chosen section of the music or video playing on a web page (A-B loop), a chosen number of times or forever, for practising a passage or listening to a favourite part on repeat.
```

**Permission justifications**

- `storage`
  ```
  Saves the user's loops (start, end, repeat count) per video or track, and their preferences, in the browser's local extension storage so they come back on the next visit. Nothing leaves the browser.
  ```
- `scripting`
  ```
  When the user turns Loopsmith on for a website from the toolbar popup, the extension registers its content script for that site only, and starts it in tabs already open on it, so the loop controls appear without a reload.
  ```
- `activeTab`
  ```
  Lets the toolbar popup read the address of the current tab when the user opens it, to show whether Loopsmith runs there and offer to turn it on for that site.
  ```
- Host permissions (built-in sites: YouTube, YouTube Music, Spotify, Apple Music, SoundCloud, Deezer, Tidal, Amazon Music, Bandcamp, Vimeo, Twitch, Bilibili, Dailymotion)
  ```
  The content script adds the loop controls to the media player on these sites and controls playback (seeking back to the loop start). A small script also runs in the page itself: on every one of these sites it lets "After the last: Next" use the site's own next-track action (the one its media keys use); on YouTube, YouTube Music, Spotify, Apple Music, SoundCloud, Deezer, Tidal and Amazon Music it also reads which track is loaded and reaches the player's audio. No page content is read or sent anywhere.
  ```
- Optional host permissions (`*://*/*`, `file:///*`)
  ```
  Only requested when the user clicks "Turn on for this site" (one site), "Turn on for every website", or "Turn on for local files" in the popup, so Loopsmith can add its loop controls to media players on sites and local audio/video files the user chooses. The user can turn it off again at any time.
  ```
- Remote code: **No, I am not using remote code.** (Everything is bundled in the package.)

**Data usage:** tick nothing in the list of data types (Loopsmith collects none), then tick the three certifications:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** not required when no data is collected. If the form insists, use
`https://github.com/noahbds/loopsmith/blob/main/PRIVACY.md` (see `PRIVACY.md` at the repository root).
