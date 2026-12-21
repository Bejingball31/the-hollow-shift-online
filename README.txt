THE HOLLOW SHIFT — ONLINE EDITION

WHAT ONLINE MODE DOES
- Players can enter a shared room code (up to 12 players per room).
- Players in the same room see one another as networked avatars.
- Different room codes keep groups separate.
- Movement positions are relayed by the WebSocket server.

IMPORTANT LIMITATION
This first online build synchronizes player presence and movement only. Doors,
room generation, drawers, Quarns, inventory, health, and entities are still
local to each player; they are not yet shared or server-authoritative.

RUN THE SERVER
1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Serve index.html from the same machine/domain on port 2567, or host the
   WebSocket server publicly and configure the game URL as described below.

DEFAULT CONNECTION
The PLAY ONLINE button connects to ws(s)://<the webpage hostname>:2567.
For a separate hosted WebSocket server, add this query parameter to the game
page URL:

  ?server=wss://YOUR-WEBSOCKET-HOST

Example (replace with your actual server address):
  https://YOUR-GAME-HOST/?server=wss://YOUR-WEBSOCKET-HOST

All players must use the same server address and room code to meet up.
Use wss:// for public websites served over HTTPS. Configure your hosting
provider to expose the WebSocket server on the assigned PORT environment
variable. Do not expose private server credentials in the game page.

SECURITY / SCOPE
The server validates basic numeric movement data and limits update frequency.
It is a lightweight presence prototype, not a competitive or cheat-resistant
server-authoritative game backend.
