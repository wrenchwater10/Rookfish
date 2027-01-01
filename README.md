# ChessCheat Pro

ChessCheat Pro is a small browser extension for experimenting with live chess-board reading, Stockfish analysis, and a floating in-page analysis panel on Chess.com.

I built this as a learning project. It is not made to support cheating, fair-play abuse, or use in rated/competitive games.

## Showcase

https://github.com/user-attachments/assets/3314dd94-f6a8-4a76-9579-f1b8bb2d2845

If the preview does not load, the local MP4 is here: [assets/showcase-video.mp4](assets/showcase-video.mp4)

## Features

- Floating analysis panel on Chess.com
- Stockfish 19 engine bundled in the extension (Lite WASM build, about 1.9 MB)
- Stockfish-powered best-move suggestions
- Main line display: the next 5 moves of the engine line
- Correct castling, en passant, and turn tracking from the board
- Mate scores shown as `M3`, `M2`, and so on
- Adjustable analysis depth, defaulting to depth 11
- Engine Elo slider (1320 to 3190) with a Reset button for full strength
- Red board marks: an animated arrow for the best move, plus start and target square highlights
- Promotion help: when the best move is a promotion, the panel shows "Promote to" and the board marks the right piece
- Minimize button: hides the panel body and shows the best move in the header
- Status badge (Ready or Active) and the analysis-only note in the footer
- Remembers your depth, Elo setting, panel position and minimized state between page loads
- Automatic stop when the game ends
- Error messages when the engine cannot load
- Automatic board orientation detection for white or black
- Move display in a simple `from -> to` format
- Evaluation bar shown from White's point of view
- Draggable overlay panel, so you can move it out of the way
- Start/stop button for quickly restarting analysis
- Clean black and white UI with a compact layout

## Installation

### Chrome or Edge

1. Clone this repository:

   ```bash
   git clone https://github.com/wrenchwater10/w.git
   ```

2. Open your browser extension page:

   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`

3. Enable Developer Mode.

4. Click Load unpacked.

5. Select the project folder you just cloned.

6. Open Chess.com and start a game or board page.

7. Use the floating ChessCheat Pro panel to start analysis.

### Firefox

1. Open `about:debugging#/runtime/this-firefox`.

2. Click Load Temporary Add-on.

3. Select the `manifest.json` file from this project.

4. Open Chess.com and use the floating panel.

Temporary Firefox add-ons are removed when the browser closes, so you may need to load it again next time.

## How to Use

1. Open a Chess.com board.

2. Click Start Analysis.

3. Adjust the depth slider if needed.

4. Move the Engine Elo slider to make the engine play weaker. The range is 1320 to 3190. Click Reset for full strength. The Elo scale comes from engine tests, not human ratings, and values below 1320 are not possible.

5. Read the suggested move in the panel.

6. The board highlights show the suggested start and target squares.

7. Drag the panel by its header if it covers something important.

8. Click the arrow button in the header to minimize the panel. The best move stays visible in the header.

9. Click Stop Analysis when you are done.

## Troubleshooting

If the extension gives an illegal or weird move, stop the analysis and start it again. In most cases this refreshes the board state and the next suggestion is correct.

If the panel does not appear:

- Refresh the Chess.com page.
- Make sure the extension is enabled.
- Make sure you loaded the project folder, not only one file.

If the board highlights look flipped:

- Stop analysis.
- Refresh the page.
- Start analysis again after the board is fully loaded.

## Engine

The extension includes Stockfish 19 (Stockfish.js 19.0.2 by Nathan Rugg) in `engine/`. It is the lite, single-threaded WASM build. It does not need special browser headers, and it is still much stronger than any human player. The full Stockfish 19 single-threaded build (`stockfish-19-single.js` and `.wasm`, about 95 MB) also works: replace the two files in `engine/` and change the file names in `setupEngine()` in `scripts/main.js`.

Stockfish.js is licensed under GPLv3. The engine files keep that license. If you share the extension, you must also share its source under the GPL.

## Notes

- This extension reads the board directly from the Chess.com page.
- It works best when the board is fully loaded and not mid-animation.
- The evaluation bar is shown from White's point of view.
- Very high analysis depth can be slow, especially in the browser.

## Disclaimer

This project is for learning, experimenting, and understanding how browser extensions, board detection, and chess engines work together.

I do not support cheating, fair-play violations, or using this tool in rated or competitive games. Use it responsibly and respect the rules of the platform you are on.

## License

MIT License. See the project files for details.
