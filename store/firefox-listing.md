# Firefox Add-ons (AMO) listing

**Résumé** (max 250 characters)

```
Loop any part of a song or video: set a start and an end, choose how many times it repeats, or forever. For practice, or to keep your favourite part on repeat, on popular music and video sites.
```

**Description** (Markdown)

```
Loop any part of a song or video, as many times as you want, then move on.

Loopsmith adds an A-B repeat to the players you already use. Mark a start and an end, choose how many times the section plays (or forever), and let it run without reaching for the mouse.

It is made for two things: practising (a guitar riff, the hard part of a song, a dance move, a language lesson) and keeping your favourite part of a song on repeat.

**What you can do**

- Set the start and end by dragging the A and B handles, typing a time (1:23, 90s, 1m30s), or grabbing the current position.
- Choose how many times a section plays, from 1 to 999, or forever.
- Add several loops on the same video or track, even overlapping or nested ones. Switch a loop off without deleting it.
- Decide what happens between loops (play on, or jump straight to the next one) and after the last one (play on, pause, play them all again, or go on to the next track or video).
- The loop button sits in the site's own player controls, next to its other buttons, and your loops show on the site's own progress bar.
- Start in one click: loop the whole video or track, or 30 seconds from where you are.
- Your loops are saved and come back when you return. Browse, search, export and import your saved loops from the toolbar popup, or share a link carrying your loops (`#loopsmith=…`).
- Loops inside other loops wait for their turn. Skip to the next or previous loop, skip a repetition, or jump to any loop.
- Zoom the slider with the mouse wheel, snap loops to each other or to video chapters, step a loop ahead or halve/double its length, or tap a key while playing to mark sections.
- Keyboard shortcuts (all remappable in the popup, plus optional browser-wide shortcuts): Shift+A / Shift+B set the start / end to now, Shift+S plays the loop, Shift+R turns looping on or off, Shift+] and Shift+[ go to the next or previous loop, Shift+M taps out sections while it plays.
- In your language: English, French, German, Spanish, Brazilian Portuguese, Japanese and Korean. Loopsmith follows your browser's language.

**Where it works**

Loopsmith works out of the box on YouTube, Spotify, Apple Music, SoundCloud, Deezer, Tidal, Amazon Music, Bandcamp and other popular video and music sites. On any other website with a video or audio player—or on local MP3/MP4 files—click the Loopsmith toolbar button and choose "Turn on for this site": it only runs where you allow it.

**Private by design**

- No account, no tracking, no analytics, no ads.
- Loopsmith never sends anything anywhere: your loops are stored in your browser only.
- It only asks for access to other websites when you turn it on for them, one site at a time.

Live streams can't be looped, since there is nothing to go back to. Loopsmith is not affiliated with any of the sites it works on.
```

**Other languages:** AMO takes a summary and description per language (*Edit Product Page* → language
menu). The Chrome descriptions in [listing-translations.md](listing-translations.md) work there too.

**Expérimental:** no. **Paiement requis:** no.

**Catégories:** Photos, musique et vidéos.

**E-mail d'assistance:** optional (shown publicly). **Site d'assistance:** `https://github.com/noahbds/loopsmith/issues`

**Licence:** Licence MIT.

**Politique de confidentialité:** yes, paste the text of `PRIVACY.md`.

**Source code:** upload `dist/loopsmith-source.zip` (made with `git archive --format=zip -o dist/loopsmith-source.zip HEAD`).

**Notes aux testeurs**

```
BUILD (the uploaded code is bundled with esbuild, not minified; the source archive is attached)
- Requirements: Node.js 20 or later (built with Node 26.13.0, npm 11.20.0), any OS.
- In the source folder: npm ci, then npm run build
- Output: dist/firefox/ (the submitted package is dist/loopsmith-firefox.xpi, a zip of that folder).
- scripts/build.mjs bundles src/entries/content.js, src/background.js, src/popup/popup.js and the page scripts in src/page/ with esbuild (format iife, no minification).

HOW TO TEST
1. Open https://www.youtube.com/watch?v=eRsGyueVLvQ (Sintel, Blender Foundation). A loop button appears in the player's control bar.
2. Click it, set Start 1:48 and End 1:55, Times to play 2, and press the play button in the panel. Playback jumps back to 1:48 once, then plays on. Coloured markers show the loop on YouTube's progress bar.
3. To see "Next": under "After the last" in the panel, choose Next and run the loop again. When it finishes, YouTube goes on to the next video.
4. On any other site with a video, click the Loopsmith toolbar button and choose "Turn on for this site" (this requests the optional permission for that site only). A loop button appears when hovering the video.

PERMISSIONS
- storage: loops and preferences, stored locally only.
- scripting: registers the content script for sites the user turns on, and starts it in tabs already open there.
- activeTab: the popup reads the current tab's address to offer turning Loopsmith on.
- Host permissions: a fixed list of media sites; any other site or local `file://` media only through the optional permission above.
- Content scripts with world "MAIN" (src/page/): youtube.js reads the YouTube player's video id, and seeks and goes to the next video through its own API; media-hook.js moves audio elements that sites never insert into the page (Spotify, SoundCloud, Apple Music, Deezer, Tidal, Amazon Music) into a hidden element so the content script can control them; media-session-core.js (in both of those, and alone as media-session.js on the other built-in sites) records the handlers the site gives navigator.mediaSession for "nexttrack" and "seekto" (plus MusicKit on Apple Music), so "After the last: Next" and player-synced seeks can call them. None of them sends data anywhere.

The extension makes no network requests and collects no data.
```
