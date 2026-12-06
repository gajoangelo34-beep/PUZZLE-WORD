# Tile Shuffle (standalone, multiplayer works anywhere)

Zero dependencies. Needs Node 18 or newer.

## Run it on your computer
    node server.js
Open http://localhost:3000. Friends on the same Wi-Fi can open http://YOUR-COMPUTER-IP:3000.

## Put it online (free options)
1. Upload this folder to a GitHub repo.
2. Create a "Web Service" on Render, Railway or Fly.io from that repo.
3. Build command: none. Start command: `node server.js`. It uses the PORT the host provides.
4. Share the public link. Players create a room, share the 4-letter code, and race.

## Good to know
- Rooms live in memory: a restart clears them, and run only one instance of the server.
- Answers stay on the server; players only receive scrambled letters, so they can't peek at the code to cheat.
- Solo mode keeps its word list in the page. Wins, best score and nickname-free player id are saved in the browser.
- Next steps if it takes off: rate limiting, a database for accounts and leaderboards, more words.
