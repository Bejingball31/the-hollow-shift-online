THE HOLLOW SHIFT — MULTIPLAYER ZIP

CONTENTS
- The_Hollow_Shift_Dog_Player_Model.html : updated game with the 3D hooded dog multiplayer avatar and walk cycle
- server.js : WebSocket server with room codes, position sync, and username relay
- package.json : Node.js start script and ws dependency

IMPORTANT
The HTML client connects to:
wss://the-hollow-shift-online.onrender.com

The included server.js is the server source. To make the username labels show each player's chosen name for everyone, deploy this server.js to the Render service that owns that URL.

RENDER DEPLOYMENT
1. Upload/extract this ZIP into a GitHub repository or deploy the folder using your normal Render workflow.
2. Create/use a Render Web Service with the repository.
3. Runtime: Node.
4. Build command: npm install
5. Start command: npm start
6. Render supplies PORT automatically; server.js uses it.
7. After deployment, keep the game's WebSocket URL pointed at the service's wss:// address.

MULTIPLAYER LIMITATIONS
This server synchronizes player presence, usernames, positions, and facing direction in rooms (up to 12 players per room). It does NOT synchronize enemy AI, damage, inventory, drawers, doors, room generation, or game progression. Those systems remain local to each player's game.
