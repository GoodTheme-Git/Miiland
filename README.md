# MiiLand
EXTRACT node_modules.tar.gz into node_modules!
=
A cozy 3D hangout: make a character, walk around the plaza, chat with friends. Eventually houses, themes, voice chat, and a MiiPuter running Pikes.

> **Disclaimer:** MiiLand is a non-commercial fan project. It is not affiliated with, endorsed by, or sponsored by Nintendo. "Mii" is a trademark of Nintendo.

## Run it

```bash
npm install
npm start
# open http://localhost:3000 in two browser tabs to see multiplayer
```

## Layout

| Path | What it is |
| --- | --- |
| `server.js` | Express + Socket.IO server: serves the client, relays movement and chat |
| `public/index.html` | Screens: title, character setup, settings, plaza |
| `public/style.css` | Aero styling (glossy pills, glass panels) |
| `public/main.js` | Three.js plaza, avatars, input, networking |

## Roadmap

1. ~~Title screen, character setup, shared plaza with chat~~
2. Accounts (nickname, login) and saved characters on the server
3. MiiHouses with themes (Mountain, Forest, Modern, Aero, Nature, Aqua) and visiting
4. Friends list
5. Voice/video chat (WebRTC)
6. MiiPuter with Pikes client
7. Desktop app (Electron or Tauri, one build for Windows/Mac/Linux)
