# BeamArena
Camera shooting game. Buttons: RELOAD (left), FIRE (right). Match length 5 minutes.
- Solo: shoot drones; the game ends when HP is 0 or time is up.
- Multiplayer (2-6 phones, same HTTPS link): each player adds their own photo showing face and clothes, taps Ready, host taps Start. Last player standing wins.

Players are recognised by face, then by clothes colour. Wear clearly different, bright clothes; a wall of the same colour can count as a hit. Photos stay on the phone; face numbers and clothes colours go to the room. Face models load from jsDelivr, so multiplayer needs internet.

Run: `npm install && npm run dev`. Deploy: push to `main` (GitHub Pages) or use Netlify.
