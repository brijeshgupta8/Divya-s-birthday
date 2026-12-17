# Divya's birthday card 💌

An interactive birthday card website, designed for phones first. It is plain HTML, CSS and JavaScript, so there is nothing to install and no build step.

**How it flows:** closed card with a wax seal → tap to open (the music starts) → letter page 1 → letter page 2 → the celebration page (banner, counting "24", balloons, confetti, a cake with candles, fireworks and a final message).

## Files

| File | What it is |
| --- | --- |
| `index.html` | Page structure, title, favicon and link-preview tags |
| `style.css` | All the styling and animation |
| `script.js` | Behaviour: pages, music, balloons, fireworks |
| `config.js` | **All the text you can change** |
| `assets/` | `music.mp3` (you add it) and `preview.jpg` (the link-preview image) |

## Change the notes and names

Open `config.js` and edit the values. Each one has a comment above it.

- `note1` and `note2` are the two letter pages. Write between the backticks (`` ` ``). A line break in the text becomes a line break on the letter, and an empty line adds a small gap. Long notes scroll inside the page. Don't type a backtick inside a note.
- `finalMessage` appears after she blows out the candles.
- `senderName` and `signOff` sign the letter and the final message. **Check `senderName`**: it is set to "Brijesh" for now.
- `name`, `age` and `date` control the card front, the banner, the big number and the date line.

## Add music

1. Put your song in the `assets` folder and name it exactly **`music.mp3`**.
2. That's it. It fades in when she taps to open, loops through every page, and pauses when she switches to another tab or app.

If the file is missing or won't play, a soft music-box version of "Happy Birthday" plays instead, so there is always music. To use a different file name, change `musicFile` in `config.js`. `musicVolume` (0 to 1) sets how loud it is.

Keep the file reasonably small (under about 5 MB) so it starts quickly on mobile data. If it takes more than about 5 seconds to load, the music box plays first and the song takes over once it has loaded.

## Preview on your computer

Opening the file by double-clicking it may block the music. Run a tiny local server from this folder instead:

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080>. To see the phone layout, open your browser's developer tools and switch on device mode.

## Publish on GitHub Pages

1. Commit and push the files to GitHub (including `assets/music.mp3`).
2. On GitHub, open the repository's **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose the `main` branch and the `/ (root)` folder, then click **Save**.
4. After a minute or two the site is live at `https://<your-username>.github.io/Divya-s-birthday/`.

### Make the WhatsApp preview show the picture

WhatsApp only shows the preview image when it has a full web address. After publishing, open `index.html` and change this line:

```html
<meta property="og:image" content="assets/preview.jpg">
```

to the full address, for example:

```html
<meta property="og:image" content="https://<your-username>.github.io/Divya-s-birthday/assets/preview.jpg">
```

The preview title says only "A little something for you 💌", so the surprise isn't spoiled. WhatsApp caches previews, so send the link to yourself first to check it, before you send it to her.

## Good to know

- Navigation: swipe, the Next button, or the left/right arrow keys. Going back works too, and extra taps are ignored while a page is turning.
- Tap any balloon to pop it. Tap the cake to blow out the candles. "Replay 🔁" goes back to the closed card.
- If her phone has "reduce motion" turned on, the animations are toned down automatically.
