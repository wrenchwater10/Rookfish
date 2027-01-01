<p align="center">
  <img src="icon.png" alt="Rookfish icon" width="180" />
</p>

# Rookfish

A Chrome extension that reads the board on Chess.com and Lichess.org, runs Stockfish 19 in the page, and shows the best move in a floating panel.

The project is a learning exercise in board reading, WASM engines, and browser UI. It is meant for study and testing. Do not use it in rated or competitive games.

## What it does

- **Live board reading.** The extension reads the pieces, the side to move, castling rights, and en passant straight from the page. No account, no external server.
- **Stockfish 19, bundled.** The lite single-thread WASM build (about 1.9 MB) is included. Nothing is downloaded at runtime.
- **Best move at a glance.** The panel shows the move as `from -> to`, the evaluation, and the next five moves of the engine line.
- **Clear board marks.** A red arrow and red squares show the move on the board. A pulsing mark shows the target square. The arrow is skipped while a promotion picker is open, so you can still click the piece you want.
- **Promotion help.** When the best move promotes a pawn, the panel shows "Promote to" and the board marks the right piece.
- **Depth and strength control.** Set the search depth (default 11). Move the Engine Elo slider from 1320 to 3190 for weaker play, or press Reset for full strength.
- **Compact panel.** The black-and-white panel can be dragged, minimized to a header with the best move, and it remembers its position, depth, Elo setting, and minimized state.
- **Safe start and stop.** Analysis stops by itself when the game ends. If the engine fails to load, the panel says so.

## Install

### Chrome and Edge

1. Clone the repo:

   ```bash
   git clone https://github.com/wrenchwater10/Rookfish.git
   ```

2. Open the extensions page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the cloned folder.
5. Open Chess.com or Lichess.org and open a board.

### Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and pick `manifest.json`.
3. Open Chess.com or Lichess.org.

Firefox removes temporary add-ons when the browser closes. Load it again after a restart.

## Using the panel

| Control | What it does |
| --- | --- |
| **Start / Stop Analysis** | Starts or stops the engine. The button label and the footer badge show the state. |
| **Analysis Depth** | Sets how deep the engine searches. Higher is slower and stronger. |
| **Engine Elo** | Limits the engine strength for practice. `Full` means no limit. `Reset` returns to full strength. |
| **Header arrow** | Minimizes the panel. The best move stays visible in the header. |
| **Header drag** | Moves the panel anywhere on the screen. |

The Engine Elo scale comes from engine test results, not from human ratings. Values below 1320 are not possible, and 3190 is still below full strength, so use Reset when you want the real best move.

The footer has a short note: analysis only, not for rated games.

## Engine

`engine/` holds Stockfish 19 (Stockfish.js 19.0.2 by Nathan Rugg), lite single-threaded WASM build. It needs no special server headers.

The full single-threaded build (`stockfish-19-single.js` and `.wasm`, about 95 MB) also works. Drop the two files into `engine/` and change the file names in `setupEngine()` in `scripts/main.js`.

Stockfish.js is licensed under GPLv3. The engine files keep that license. If you share a build of this extension, share its source under the same license too.

## Troubleshooting

- **No panel on Chess.com or Lichess.** Reload the page and check that the extension is enabled and loaded from the folder, not a single file.
- **Wrong or illegal move.** Press Stop, then Start again. The board is re-read and the next suggestion is correct in most cases.
- **Marks look flipped.** Stop analysis, reload the page, and start again after the board has finished loading.
- **No move appears.** Wait for the board animation to end. The extension reads the board about every 200 ms.

## Limitations

- The extension reads the page's pieces and uses that as the position. It does not check the whole game history.
- Very deep searches are slow in a browser tab.
- Elo limiting changes move choice. The shown "best move" is the engine's best move at the chosen strength, not the absolute best move.

## Disclaimer

This project exists to learn how browser extensions, page reading, and chess engines fit together. It is not built to support cheating or unfair play. Follow the rules of any platform you use.

## License

MIT License. See the project files for details.
