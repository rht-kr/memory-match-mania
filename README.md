# Memory Match Mania

A sleek, responsive browser-based **3D card matching game** built with vanilla HTML5, CSS3, JavaScript, and Web Audio API.

## Live Demo & Download (Installable App / PWA)

- **Play online:** https://rht-kr.github.io/memory-match-mania/
- **Portfolio:** https://professional-portfolio-one-mauve.vercel.app

You can install Memory Match Mania as a standalone offline-ready app directly from the browser:
- **Android / Chrome:** Tap **Install** in the top bar (or browser menu **⋮ → Install app**).
- **iPhone / iPad (Safari):** Tap **Share → Add to Home Screen**.
- **Desktop (Chrome / Edge):** Click **Install** in the top bar or the address-bar install icon.

## Features

- **3 Difficulty Levels:** Easy (`4×3`), Medium (`4×4`), and Hard (`6×4`)
- **3 Card Themes:** Space, Arcade, and Nature
- **Smooth 3D Flip Animations:** CSS perspective flips, match pop glow, and mismatch shake
- **Live HUD:** Moves, Timer, Match progress, Combo streak multiplier, and Local Best Score
- **Peek Power-Up:** Briefly reveal unmatched cards when stuck
- **Synthesized Sound Effects:** Built with the Web Audio API (no external audio files) with Mute toggle
- **Victory Celebration:** Star rating, accuracy percentage, max combo, new record banner, and confetti burst
- **Keyboard Shortcuts:** `R` (New Game), `H` (Peek), `M` (Mute)
- **Accessibility & Motion Support:** ARIA labels and `prefers-reduced-motion` support

## Tech Stack

- HTML5
- CSS3 (3D Transforms, Glassmorphism, Responsive Grid)
- Vanilla JavaScript (ES6+, `localStorage`)
- Web Audio API & HTML5 Canvas Confetti

## Run Locally

Open `index.html` in any modern browser, or serve the folder with any static server:

```bash
npx serve .
```
