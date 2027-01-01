/**
 * Rookfish - Chess Analysis Extension
 * Features: Auto-detect player color, optimized polling, tournament-grade UI
 */

var hackRunning = false;
var globalDepth = 11;
var engine = null;
var getPlays = null;
var gameState = null;
var engineReady = false;
var engineSearching = false;
var stopSent = false;
var pendingRequest = false;
var engineHandshakeTimer = null;
var engineBlobUrl = null;
var lastPvDepth = -1;
var lastScoreDepth = -1;
var lastUnmatchedBoardPart = null;
var playerIsBlack = false;
var currentBestMove = null;
var promoPickerOpen = false;
var arrowGradientSeq = 0;
// null means full strength. A number limits the engine to that Elo.
var eloLimit = null;

const ELO_MIN = 1320;
const ELO_MAX = 3190;
const ELO_STEP = 10;
const STARTING_FEN_PART = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const ALL_SQUARES = [];
for (let r = 1; r <= 8; r++) for (const f of FILES) ALL_SQUARES.push(f + r);

// Design tokens - Pure Black & White Theme
const STYLES = `
  /* Import fonts */
  @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Inter:wght@400;500;600;700&display=swap');

  /* CSS Variables */
  :root {
    --cc-bg-primary: #000000;
    --cc-bg-secondary: #0a0a0a;
    --cc-text-primary: #ffffff;
    --cc-text-secondary: rgba(255, 255, 255, 0.62);
    --cc-text-muted: rgba(255, 255, 255, 0.38);
    --cc-border: rgba(255, 255, 255, 0.14);
    --cc-border-strong: rgba(255, 255, 255, 0.34);
    --cc-eval-black: #1c1c1c;
    --cc-ease: cubic-bezier(0.22, 1, 0.36, 1);
    --cc-ease-soft: cubic-bezier(0.4, 0, 0.2, 1);
    --cc-fast: 0.16s;
    --cc-med: 0.28s;
  }

  /* Main Panel Container */
  .cc-panel {
    position: fixed;
    top: 80px;
    right: 20px;
    width: 320px;
    background: var(--cc-bg-primary);
    border: 1px solid var(--cc-border);
    border-radius: 16px;
    padding: 0;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    z-index: 999999;
    box-shadow:
      0 0 0 1px rgba(255, 255, 255, 0.05),
      0 24px 48px -16px rgba(0, 0, 0, 0.85);
    overflow: hidden;
    animation: cc-panel-in 0.34s var(--cc-ease) both;
    transition: border-color var(--cc-med) var(--cc-ease), box-shadow var(--cc-med) var(--cc-ease);
  }

  .cc-panel:hover,
  .cc-panel.cc-dragging {
    border-color: var(--cc-border-strong);
    box-shadow:
      0 0 0 1px rgba(255, 255, 255, 0.1),
      0 28px 56px -16px rgba(0, 0, 0, 0.95);
  }

  @keyframes cc-panel-in {
    from { opacity: 0; transform: translateY(-6px) scale(0.985); }
    to { opacity: 1; transform: none; }
  }

  /* Panel Header */
  .cc-header {
    background: var(--cc-bg-primary);
    padding: 11px 12px;
    border-bottom: 1px solid var(--cc-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    cursor: move;
    touch-action: none;
    transition: border-color var(--cc-med) var(--cc-ease);
  }

  .cc-panel.cc-dragging .cc-header {
    cursor: grabbing;
  }

  .cc-logo {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    min-width: 0;
  }

  .cc-logo-icon {
    width: 26px;
    height: 26px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .cc-logo-icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    filter: invert(1);
    transition: filter var(--cc-med) var(--cc-ease);
  }

  .cc-panel:hover .cc-logo-icon img {
    filter: invert(1) drop-shadow(0 0 6px rgba(255, 255, 255, 0.45));
  }

  .cc-logo-text {
    font-size: 13.5px;
    font-weight: 700;
    color: var(--cc-text-primary);
    letter-spacing: -0.2px;
    white-space: nowrap;
  }

  .cc-logo-text span {
    color: var(--cc-text-primary);
  }

  .cc-mini-move {
    display: none;
    font-family: 'JetBrains Mono', monospace;
    font-size: 14px;
    font-weight: 600;
    color: var(--cc-text-primary);
    letter-spacing: 0.5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 150px;
  }

  .cc-status-badge {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 8.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.7px;
    padding: 4px 8px;
    border-radius: 999px;
    background: transparent;
    border: 1px solid var(--cc-border);
    color: var(--cc-text-secondary);
    transition: background var(--cc-med) var(--cc-ease), color var(--cc-med) var(--cc-ease), border-color var(--cc-med) var(--cc-ease);
    white-space: nowrap;
  }

  .cc-status-badge .dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--cc-text-muted);
    transition: background var(--cc-med) var(--cc-ease);
  }

  .cc-status-badge.active {
    background: #ffffff;
    border-color: #ffffff;
    color: #000000;
  }

  .cc-status-badge.active .dot {
    background: #000000;
    animation: pulse 1.8s ease-in-out infinite;
  }

  .cc-status-badge.active #cc-status-text {
    color: #000000;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.45; transform: scale(0.85); }
  }

  /* Player Color Indicator */
  .cc-header-right {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
    /* Keep the color chip next to the minimize button on the right */
    margin-left: auto;
  }

  .cc-player-indicator {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 24px;
    padding: 0 8px;
    background: transparent;
    border: 1px solid var(--cc-border);
    border-radius: 999px;
    font-size: 9px;
    line-height: 1;
    white-space: nowrap;
    transition: border-color var(--cc-med) var(--cc-ease);
  }

  .cc-player-indicator .cc-piece {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    line-height: 1;
    color: #ffffff;
  }

  .cc-player-indicator .cc-color-text {
    color: var(--cc-text-primary);
    font-weight: 600;
  }

  .cc-player-indicator.white {
    border-color: rgba(255, 255, 255, 0.3);
  }

  .cc-player-indicator.black {
    border-color: rgba(255, 255, 255, 0.18);
  }

  /* Minimize button */
  .cc-min-btn {
    width: 24px;
    height: 24px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background: transparent;
    border: 1px solid var(--cc-border);
    border-radius: 7px;
    color: var(--cc-text-primary);
    cursor: pointer;
    transition: background var(--cc-fast) var(--cc-ease), border-color var(--cc-fast) var(--cc-ease), color var(--cc-fast) var(--cc-ease), transform var(--cc-fast) var(--cc-ease);
  }

  .cc-min-btn:hover {
    background: #ffffff;
    border-color: #ffffff;
    color: #000000;
  }

  .cc-min-btn:active {
    transform: scale(0.9);
  }

  .cc-min-btn svg {
    width: 14px;
    height: 14px;
    transition: transform var(--cc-med) var(--cc-ease);
  }

  .cc-panel.cc-minimized .cc-min-btn svg {
    transform: rotate(180deg);
  }

  /* Minimized state */
  .cc-panel.cc-minimized .cc-logo-text,
  .cc-panel.cc-minimized .cc-header-right {
    display: none;
  }

  .cc-panel.cc-minimized .cc-mini-move {
    display: block;
  }

  .cc-panel.cc-minimized .cc-header {
    border-bottom-color: transparent;
  }

  /* Panel Body */
  .cc-body {
    padding: 16px;
    max-height: 560px;
    opacity: 1;
    overflow: hidden;
    transition: max-height 0.38s var(--cc-ease), opacity 0.22s ease, padding 0.38s var(--cc-ease);
  }

  .cc-panel.cc-minimized .cc-body {
    max-height: 0;
    opacity: 0;
    padding-top: 0;
    padding-bottom: 0;
    pointer-events: none;
  }

  /* Toggle Button */
  .cc-toggle-wrapper {
    margin-bottom: 16px;
  }

  .cc-toggle {
    width: 100%;
    padding: 12px 20px;
    border: none;
    border-radius: 10px;
    font-family: 'Inter', sans-serif;
    font-size: 13.5px;
    font-weight: 600;
    letter-spacing: 0.2px;
    text-transform: none;
    cursor: pointer;
    transition: background var(--cc-med) var(--cc-ease), color var(--cc-med) var(--cc-ease), transform var(--cc-fast) var(--cc-ease), box-shadow var(--cc-med) var(--cc-ease), opacity var(--cc-med) var(--cc-ease);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    position: relative;
  }

  .cc-toggle.start {
    background: #ffffff;
    color: #000000;
    box-shadow: 0 0 0 rgba(255, 255, 255, 0);
  }

  .cc-toggle.start:hover {
    transform: translateY(-1px);
    box-shadow: 0 8px 24px rgba(255, 255, 255, 0.18);
  }

  .cc-toggle.start:active {
    transform: scale(0.985);
  }

  .cc-toggle.stop {
    background: transparent;
    color: #ffffff;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.45);
  }

  .cc-toggle.stop:hover {
    background: rgba(255, 255, 255, 0.1);
    box-shadow: inset 0 0 0 1px #ffffff;
  }

  .cc-toggle.stop:active {
    transform: scale(0.985);
  }

  .cc-toggle:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none !important;
    box-shadow: none;
  }

  /* Depth Control */
  .cc-depth-control {
    margin-bottom: 16px;
  }

  .cc-control-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .cc-control-label span {
    font-size: 10px;
    font-weight: 600;
    color: var(--cc-text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.9px;
  }

  .cc-depth-value {
    font-family: 'JetBrains Mono', monospace;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--cc-text-primary);
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.16);
    padding: 1px 8px;
    border-radius: 6px;
    transition: background var(--cc-fast) var(--cc-ease), border-color var(--cc-fast) var(--cc-ease);
  }

  .cc-depth-value.cc-bump {
    animation: cc-bump 0.22s var(--cc-ease);
  }

  @keyframes cc-bump {
    0% { transform: scale(1.12); }
    100% { transform: scale(1); }
  }

  .cc-slider-container {
    position: relative;
    height: 4px;
    background: rgba(255, 255, 255, 0.16);
    border-radius: 999px;
    overflow: visible;
  }

  .cc-slider-fill {
    position: absolute;
    top: 0;
    left: 0;
    height: 100%;
    background: #ffffff;
    border-radius: 999px;
    transition: width 0.12s var(--cc-ease-soft);
  }

  .cc-slider {
    position: absolute;
    top: 50%;
    left: 0;
    transform: translateY(-50%);
    width: 100%;
    height: 24px;
    -webkit-appearance: none;
    appearance: none;
    background: transparent;
    cursor: pointer;
    margin: 0;
  }

  .cc-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 14px;
    height: 14px;
    margin-top: -5px;
    background: #000000;
    border: 2px solid #ffffff;
    border-radius: 50%;
    cursor: pointer;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
    transition: transform var(--cc-fast) var(--cc-ease), box-shadow var(--cc-fast) var(--cc-ease);
  }

  .cc-slider::-webkit-slider-thumb:hover {
    transform: scale(1.18);
    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.18), 0 2px 6px rgba(0, 0, 0, 0.6);
  }

  .cc-slider::-moz-range-thumb {
    width: 10px;
    height: 10px;
    background: #000000;
    border: 2px solid #ffffff;
    border-radius: 50%;
    cursor: pointer;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
  }

  .cc-depth-hints {
    display: flex;
    justify-content: space-between;
    margin-top: 7px;
    font-size: 9px;
    letter-spacing: 0.5px;
    color: var(--cc-text-muted);
  }

  /* Elo control */
  .cc-elo-right {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .cc-reset-btn {
    font-family: 'Inter', sans-serif;
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.6px;
    text-transform: uppercase;
    color: var(--cc-text-secondary);
    background: transparent;
    border: 1px solid var(--cc-border);
    border-radius: 6px;
    padding: 2px 7px;
    cursor: pointer;
    transition: color var(--cc-fast) var(--cc-ease), border-color var(--cc-fast) var(--cc-ease), background var(--cc-fast) var(--cc-ease), transform var(--cc-fast) var(--cc-ease);
  }

  .cc-reset-btn:hover {
    color: var(--cc-text-primary);
    border-color: var(--cc-border-strong);
    background: rgba(255, 255, 255, 0.08);
  }

  .cc-reset-btn:active {
    transform: scale(0.96);
  }

  /* Best Move Card */
  .cc-move-display {
    background: var(--cc-bg-secondary);
    border-radius: 14px;
    padding: 14px;
    border: 1px solid var(--cc-border);
    transition: border-color var(--cc-med) var(--cc-ease);
  }

  .cc-move-display:hover {
    border-color: var(--cc-border-strong);
  }

  .cc-move-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 10px;
  }

  .cc-move-header svg {
    width: 14px;
    height: 14px;
    color: var(--cc-text-primary);
  }

  .cc-move-header span {
    font-size: 10px;
    font-weight: 600;
    color: var(--cc-text-secondary);
    text-transform: uppercase;
    letter-spacing: 1px;
  }

  .cc-best-move {
    font-family: 'JetBrains Mono', monospace;
    font-size: 26px;
    font-weight: 600;
    color: var(--cc-text-primary);
    text-align: center;
    padding: 14px 10px;
    background: #000000;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 10px;
    letter-spacing: 1.5px;
    min-height: 58px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: color var(--cc-med) var(--cc-ease), border-color var(--cc-med) var(--cc-ease), background var(--cc-med) var(--cc-ease);
  }

  .cc-best-move.calculating {
    color: var(--cc-text-muted);
    font-size: 17px;
    letter-spacing: 0.5px;
    animation: shimmer 1.5s ease-in-out infinite;
  }

  @keyframes shimmer {
    0%, 100% { opacity: 0.45; }
    50% { opacity: 1; }
  }

  .cc-best-move.ready {
    color: #ffffff;
    border-color: rgba(255, 255, 255, 0.35);
    text-shadow: 0 0 18px rgba(255, 255, 255, 0.35);
  }

  .cc-best-move.promo {
    font-size: 17px;
    letter-spacing: 0.5px;
  }

  .cc-best-move.cc-pop {
    animation: cc-pop 0.3s var(--cc-ease);
  }

  @keyframes cc-pop {
    0% { transform: scale(0.96); opacity: 0.5; }
    100% { transform: scale(1); opacity: 1; }
  }

  /* Promotion answer box */
  .cc-promo-box {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    margin-bottom: 10px;
    padding: 9px 12px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.09);
    border: 1px solid #ffffff;
    box-shadow: 0 0 18px rgba(255, 255, 255, 0.16);
  }

  .cc-promo-piece {
    font-size: 34px;
    line-height: 1;
    color: #ffffff;
    text-shadow: 0 0 12px rgba(255, 255, 255, 0.55);
  }

  .cc-promo-info {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }

  .cc-promo-title {
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 1px;
    text-transform: uppercase;
    color: var(--cc-text-secondary);
  }

  .cc-promo-name {
    font-size: 22px;
    font-weight: 700;
    line-height: 1.1;
    color: #ffffff;
  }

  /* Promotion picker marker (drawn on the chess.com picker) */
  .cc-promo-best {
    outline: 4px solid #ffffff !important;
    outline-offset: -4px !important;
    border-radius: 10px !important;
    box-shadow: 0 0 0 3px #ffffff, 0 0 24px rgba(255, 255, 255, 0.9), 0 0 0 6px rgba(0, 0, 0, 0.55) !important;
    z-index: 2147483000 !important;
  }

  .cc-promo-label {
    position: fixed;
    z-index: 2147483646;
    pointer-events: none;
    background: #ffffff;
    color: #000000;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    font-weight: 700;
    font-size: 14px;
    line-height: 1.2;
    padding: 6px 10px;
    border-radius: 8px;
    white-space: nowrap;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.55);
    animation: cc-pop 0.24s var(--cc-ease);
  }

  /* The board marks must not cover the promotion picker */
  body.cc-promo-open .cheat-highlight,
  body.cc-promo-open .cc-move-arrow {
    display: none !important;
  }

  /* Eval Bar */
  .cc-eval-container {
    margin-top: 12px;
  }

  .cc-eval-bar {
    height: 18px;
    background: var(--cc-eval-black);
    border: 1px solid var(--cc-border);
    border-radius: 999px;
    overflow: hidden;
    position: relative;
  }

  .cc-eval-fill {
    position: absolute;
    top: 0;
    left: 0;
    height: 100%;
    background: #ffffff;
    transition: width 0.45s var(--cc-ease);
    border-radius: 999px;
  }

  .cc-eval-value {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    font-family: 'JetBrains Mono', monospace;
    font-size: 10.5px;
    font-weight: 600;
    color: #ffffff;
    mix-blend-mode: difference;
  }

  /* Engine Line */
  .cc-line {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin-top: 8px;
    padding: 7px 10px;
    background: #000000;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 8px;
    min-height: 30px;
  }

  .cc-line-label {
    font-size: 9px;
    font-weight: 600;
    color: var(--cc-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.8px;
    padding-top: 1px;
    flex-shrink: 0;
  }

  .cc-line-moves {
    font-family: 'JetBrains Mono', monospace;
    font-size: 10.5px;
    line-height: 1.55;
    color: var(--cc-text-secondary);
    word-break: break-word;
  }

  .cc-best-move.error {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.07);
    border-color: rgba(255, 255, 255, 0.25);
    font-family: 'Inter', sans-serif;
    font-size: 12.5px;
    letter-spacing: 0;
    padding: 12px 8px;
  }

  /* Footer */
  .cc-footer {
    padding: 9px 14px 10px;
    background: var(--cc-bg-primary);
    border-top: 1px solid var(--cc-border);
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    max-height: 90px;
    overflow: hidden;
    opacity: 1;
    transition: max-height 0.38s var(--cc-ease), opacity 0.2s ease, padding 0.38s var(--cc-ease), border-color 0.2s ease;
  }

  .cc-panel.cc-minimized .cc-footer {
    max-height: 0;
    opacity: 0;
    padding-top: 0;
    padding-bottom: 0;
    border-top-color: transparent;
    pointer-events: none;
  }

  .cc-footer-text {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    text-align: left;
    min-width: 0;
  }

  .cc-footer-text span {
    font-size: 9.5px;
    color: var(--cc-text-muted);
  }

  .cc-footer-text .cc-footer-note {
    font-size: 9px;
    color: var(--cc-text-muted);
    opacity: 0.75;
  }

  .cc-footer-text span strong {
    color: var(--cc-text-primary);
    font-weight: 600;
  }

  /* Highlight Squares - Both red. The target square pulses with a soft ease. */
  .cheat-highlight {
    position: absolute;
    border-radius: 4px;
    pointer-events: none;
    z-index: 100;
    transition: opacity 0.25s var(--cc-ease-soft) !important;
  }

  .cheat-highlight.from-square {
    background: rgba(239, 68, 68, 0.34) !important;
    box-shadow: inset 0 0 0 3px #ef4444, 0 0 0 1px rgba(0, 0, 0, 0.3), 0 0 14px rgba(239, 68, 68, 0.35) !important;
  }

  .cheat-highlight.to-square {
    background-color: rgba(239, 68, 68, 0.34);
    animation: cc-target-pulse 1.35s ease-in-out infinite;
  }

  @keyframes cc-target-pulse {
    0%, 100% {
      background-color: rgba(239, 68, 68, 0.5);
      box-shadow: inset 0 0 0 4px #ef4444, 0 0 0 1px rgba(0, 0, 0, 0.3), 0 0 22px rgba(239, 68, 68, 0.85);
    }
    50% {
      background-color: rgba(239, 68, 68, 0.22);
      box-shadow: inset 0 0 0 4px rgba(239, 68, 68, 0.45), 0 0 0 1px rgba(0, 0, 0, 0.3), 0 0 6px rgba(239, 68, 68, 0.2);
    }
  }

  /* Move Arrow (SVG drawn inside the board) */
  .cc-move-arrow {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 101;
    overflow: visible;
    filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.35));
  }

  /* The shaft draws itself from the start square to the target square */
  .cc-move-arrow .cc-arrow-outline-line,
  .cc-move-arrow .cc-arrow-shaft {
    fill: none;
    stroke-linecap: round;
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: cc-arrow-draw 0.3s var(--cc-ease) forwards;
  }

  .cc-move-arrow .cc-arrow-outline-line {
    stroke: #6b1111;
    stroke-width: 1.7;
  }

  .cc-move-arrow .cc-arrow-shaft {
    stroke-width: 1.15;
  }

  /* The head fades in at the tip when the shaft gets there */
  .cc-move-arrow .cc-arrow-outline-head,
  .cc-move-arrow .cc-arrow-head {
    stroke-linejoin: round;
    stroke-width: 0.5;
    opacity: 0;
    animation: cc-arrow-head-in 0.16s var(--cc-ease) 0.18s forwards;
  }

  .cc-move-arrow .cc-arrow-outline-head {
    fill: #6b1111;
    stroke: #6b1111;
  }

  @keyframes cc-arrow-draw {
    from { stroke-dashoffset: 1; }
    to { stroke-dashoffset: 0; }
  }

  @keyframes cc-arrow-head-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  /* ---------- Page style isolation ----------
     Sites like Lichess add global rules for inputs, buttons and images.
     These rules with a stronger selector keep the panel the same on both sites. */
  #cc-panel,
  #cc-panel *,
  #cc-panel *::before,
  #cc-panel *::after {
    box-sizing: border-box;
  }

  #cc-panel input[type="range"].cc-slider {
    position: absolute;
    top: 50%;
    left: 0;
    transform: translateY(-50%);
    width: 100%;
    height: 24px;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    border-radius: 0 !important;
    outline: none !important;
    background: transparent !important;
    box-shadow: none !important;
    -webkit-appearance: none !important;
    appearance: none !important;
    cursor: pointer;
  }

  #cc-panel input[type="range"].cc-slider::-webkit-slider-runnable-track {
    -webkit-appearance: none;
    appearance: none;
    height: 4px;
    background: transparent;
    border: 0;
  }

  #cc-panel input[type="range"].cc-slider::-moz-range-track {
    height: 4px;
    background: transparent;
    border: 0;
  }

  #cc-panel input[type="range"].cc-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 14px;
    height: 14px;
    /* Center the 14px dot on the 4px track (14 - 4) / 2 = 5 */
    margin-top: -5px;
    background: #000000;
    border: 2px solid #ffffff;
    border-radius: 50%;
    cursor: pointer;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
  }

  #cc-panel input[type="range"].cc-slider::-moz-range-thumb {
    width: 10px;
    height: 10px;
    background: #000000;
    border: 2px solid #ffffff;
    border-radius: 50%;
    cursor: pointer;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
  }

  #cc-panel button,
  #cc-panel input {
    min-height: 0;
    text-shadow: none;
  }

  #cc-panel button:focus,
  #cc-panel input:focus {
    outline: none;
  }

  #cc-panel img,
  #cc-panel svg {
    max-width: none;
  }

  /* Responsive */
  @media (max-width: 768px) {
    .cc-panel {
      width: calc(100% - 40px);
      right: 20px;
      left: 20px;
      top: auto;
      bottom: 20px;
    }
  }

  /* Respect reduced motion settings */
  @media (prefers-reduced-motion: reduce) {
    .cc-panel,
    .cc-panel *,
    .cheat-highlight,
    .cc-move-arrow,
    .cc-move-arrow * {
      animation-duration: 0.01ms !important;
      animation-delay: 0s !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }
`;

// Create and inject styles
function injectStyles() {
  const styleEl = document.createElement('style');
  styleEl.id = 'cc-styles';
  styleEl.textContent = STYLES;
  document.head.appendChild(styleEl);
}

// ---------- Lichess helpers ----------

const LICHESS_PIECE_TYPES = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };

function isLichess() {
  return typeof location !== 'undefined' && /(^|\.)lichess\.org$/i.test(location.hostname || '');
}

// The board element for the current site.
function getBoardElement() {
  if (isLichess()) return document.querySelector('cg-board');
  return document.querySelector('wc-chess-board');
}

// Read the Lichess board pieces into a square -> piece map.
// Returns null while a piece is moving or dragged, so the caller waits.
function readLichessPieces(board) {
  const wrap = board.closest ? board.closest('.cg-wrap') : null;
  const flipped = !!(wrap && wrap.classList.contains('orientation-black'));
  const rect = board.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const size = rect.width / 8;
  const map = {};
  for (const el of board.querySelectorAll('piece')) {
    if (el.classList.contains('ghost')) continue;
    if (el.classList.contains('dragging') || el.classList.contains('anim') || el.classList.contains('fading')) return null;
    const color = el.classList.contains('white') ? 'w' : el.classList.contains('black') ? 'b' : null;
    let type = null;
    for (const c of el.classList) {
      if (LICHESS_PIECE_TYPES[c]) { type = LICHESS_PIECE_TYPES[c]; break; }
    }
    if (!color || !type) continue;
    const style = el.getAttribute('style') || '';
    let col;
    let row;
    const px = /translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/.exec(style);
    const pct = /translate\(\s*(-?[\d.]+)%\s*,\s*(-?[\d.]+)%\s*\)/.exec(style);
    if (px) {
      col = Number(px[1]) / size;
      row = Number(px[2]) / size;
    } else if (pct) {
      col = Number(pct[1]) / 12.5;
      row = Number(pct[2]) / 12.5;
    } else {
      const pr = el.getBoundingClientRect();
      col = (pr.left - rect.left) / size;
      row = (pr.top - rect.top) / size;
    }
    if (Math.abs(col - Math.round(col)) > 0.12 || Math.abs(row - Math.round(row)) > 0.12) return null;
    const c = Math.round(col);
    const r = Math.round(row);
    if (c < 0 || c > 7 || r < 0 || r > 7) continue;
    const file = flipped ? 7 - c : c;
    const rank = flipped ? r + 1 : 8 - r;
    map[FILES[file] + rank] = color === 'w' ? type.toUpperCase() : type;
  }
  if (Object.keys(map).length === 0) return null;
  return map;
}

function getLichessFenPart() {
  const board = document.querySelector('cg-board');
  if (!board) return '';
  const map = readLichessPieces(board);
  if (!map) return '';
  return boardMapToFen(map);
}

// Lichess shows the active clock with the class "running".
function detectLichessSideToMove() {
  const running = document.querySelector('.rclock.running');
  if (running && !running.classList.contains('outoftime')) {
    if (running.classList.contains('rclock-white')) return 'w';
    if (running.classList.contains('rclock-black')) return 'b';
  }
  return null;
}

// Generate FEN string from board
function getFenString() {
  let fen_string = "";
  let emptyCount = 0;

  if (isLichess()) return getLichessFenPart();

  // Try multiple selector patterns for chess.com
  const board = document.querySelector("wc-chess-board");
  if (!board) return "";

  for (let i = 8; i >= 1; i--) {
    for (let j = 1; j <= 8; j++) {
      // Try different square naming conventions
      const position = `${j}${i}`;
      const altPosition = `${String.fromCharCode(96 + j)}${i}`; // a1, b2, etc

      // Find piece at this position
      let piece = null;

      // Method 1: Direct piece class
      const pieceEl = board.querySelector(`.piece.square-${position}`);
      if (pieceEl) {
        const classes = Array.from(pieceEl.classList);
        piece = classes.find(c => c.length === 2 && 'wb'.includes(c[0]));
      }

      // Method 2: Alt position naming
      if (!piece) {
        const pieceElAlt = board.querySelector(`.piece.square-${altPosition}`);
        if (pieceElAlt) {
          const classes = Array.from(pieceElAlt.classList);
          piece = classes.find(c => c.length === 2 && 'wb'.includes(c[0]));
        }
      }

      // Method 3: Look for any piece with matching square in class
      if (!piece) {
        const allPieces = board.querySelectorAll('.piece');
        for (const p of allPieces) {
          if (p.classList.contains(`square-${position}`) || p.classList.contains(`square-${altPosition}`)) {
            const classes = Array.from(p.classList);
            piece = classes.find(c => c.length === 2 && 'wb'.includes(c[0]));
            break;
          }
        }
      }

      if (piece) {
        // Add empty count if any
        if (emptyCount > 0) {
          fen_string += emptyCount;
          emptyCount = 0;
        }
        // Add piece
        if (piece[0] === 'b') {
          fen_string += piece[1];
        } else {
          fen_string += piece[1].toUpperCase();
        }
      } else {
        emptyCount++;
      }

      // Add row separator
      if (j == 8 && i != 1) {
        if (emptyCount > 0) {
          fen_string += emptyCount;
          emptyCount = 0;
        }
        fen_string += "/";
      }
    }
  }

  // Final empty count for last row
  if (emptyCount > 0) {
    fen_string += emptyCount;
  }

  return fen_string;
}

// ---------- Settings ----------

function loadSettings(callback) {
  try {
    const area = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) ? chrome.storage.local : null;
    if (!area) { callback(null); return; }
    area.get('ccSettings', (data) => {
      callback(data && data.ccSettings ? data.ccSettings : null);
    });
  } catch (err) {
    callback(null);
  }
}

function saveSettings(patch) {
  try {
    const area = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) ? chrome.storage.local : null;
    if (!area) return;
    area.get('ccSettings', (data) => {
      const next = Object.assign({}, data && data.ccSettings ? data.ccSettings : {}, patch);
      area.set({ ccSettings: next });
    });
  } catch (err) {
    // Settings are optional. Ignore errors.
  }
}

function applyDepthToUI() {
  const depthSlider = document.getElementById('cc-depth-slider');
  const depthDisplay = document.getElementById('cc-depth-display');
  const sliderFill = document.getElementById('cc-slider-fill');
  if (depthSlider) depthSlider.value = globalDepth;
  if (depthDisplay) depthDisplay.textContent = globalDepth;
  if (sliderFill) sliderFill.style.width = `${(globalDepth / 40) * 100}%`;
}

function clampElo(value) {
  if (typeof value !== 'number' || !isFinite(value)) return null;
  const stepped = Math.round(value / ELO_STEP) * ELO_STEP;
  return Math.min(ELO_MAX, Math.max(ELO_MIN, stepped));
}

// Show the engine strength in the panel. "Full" means no limit.
function applyEloToUI() {
  const slider = document.getElementById('cc-elo-slider');
  const display = document.getElementById('cc-elo-display');
  const fill = document.getElementById('cc-elo-fill');
  const value = eloLimit === null ? ELO_MAX : eloLimit;
  if (slider) slider.value = value;
  if (display) display.textContent = eloLimit === null ? 'Full' : String(eloLimit);
  if (fill) fill.style.width = `${((value - ELO_MIN) / (ELO_MAX - ELO_MIN)) * 100}%`;
}

// ---------- Board state ----------

function parseBoard(boardPart) {
  const map = {};
  const ranks = boardPart.split('/');
  if (ranks.length !== 8) return null;
  for (let i = 0; i < 8; i++) {
    const rank = 8 - i;
    let file = 0;
    for (const ch of ranks[i]) {
      if ('12345678'.includes(ch)) {
        file += parseInt(ch, 10);
      } else if ('rnbqkpRNBQKP'.includes(ch)) {
        if (file > 7) return null;
        map[FILES[file] + rank] = ch;
        file += 1;
      } else {
        return null;
      }
    }
    if (file !== 8) return null;
  }
  // A pawn cannot stand on the first or last rank. chess.com shows this
  // while the promotion picker is open. Treat that board as not ready.
  for (const sq of ALL_SQUARES) {
    const piece = map[sq];
    if (piece && typeOf(piece) === 'p' && (sq[1] === '1' || sq[1] === '8')) return null;
  }
  return map;
}

function boardMapToFen(map) {
  let out = '';
  for (let rank = 8; rank >= 1; rank--) {
    let empty = 0;
    for (const f of FILES) {
      const piece = map[f + rank];
      if (piece) {
        if (empty > 0) { out += empty; empty = 0; }
        out += piece;
      } else {
        empty += 1;
      }
    }
    if (empty > 0) out += empty;
    if (rank > 1) out += '/';
  }
  return out;
}

function colorOf(piece) { return piece === piece.toUpperCase() ? 'w' : 'b'; }
function typeOf(piece) { return piece.toLowerCase(); }
function squareToCoords(sq) { return { file: FILES.indexOf(sq[0]), rank: parseInt(sq[1], 10) }; }

function inferCastling(map) {
  let rights = '';
  if (map['e1'] === 'K') {
    if (map['h1'] === 'R') rights += 'K';
    if (map['a1'] === 'R') rights += 'Q';
  }
  if (map['e8'] === 'k') {
    if (map['h8'] === 'r') rights += 'k';
    if (map['a8'] === 'r') rights += 'q';
  }
  return rights || '-';
}

function buildFenFromState(state) {
  return `${state.boardPart} ${state.sideToMove} ${state.castling} ${state.ep} ${state.halfmove} ${state.fullmove}`;
}

function resyncState(boardPart, map, sideToMove) {
  const count = getMoveCountFromMoveList();
  gameState = {
    boardPart,
    map,
    sideToMove,
    castling: boardPart === STARTING_FEN_PART ? 'KQkq' : inferCastling(map),
    ep: '-',
    halfmove: 0,
    fullmove: Math.max(1, Math.ceil((count || 0) / 2) || 1)
  };
}

function detectMoveChanges(oldMap, newMap) {
  const removed = [];
  const added = [];
  for (const sq of ALL_SQUARES) {
    const before = oldMap[sq] || null;
    const after = newMap[sq] || null;
    if (before && !after) removed.push({ sq, piece: before });
    else if (!before && after) added.push({ sq, piece: after });
    else if (before && after && before !== after) {
      removed.push({ sq, piece: before });
      added.push({ sq, piece: after });
    }
  }

  if (added.length === 0 || removed.length === 0) return null;

  // One piece appears: normal move, capture, en passant, or promotion
  if (added.length === 1) {
    const to = added[0];
    const toColor = colorOf(to.piece);
    const toCoord = squareToCoords(to.sq);
    let pool = removed.filter(item => colorOf(item.piece) === toColor);
    if (pool.length === 0) pool = removed.slice();

    let from = null;
    if (toCoord.rank === 1 || toCoord.rank === 8) {
      from = pool.find(item => typeOf(item.piece) === 'p' && (colorOf(item.piece) === 'w' ? toCoord.rank === 8 : toCoord.rank === 1)) || null;
    }
    if (!from) from = pool.find(item => typeOf(item.piece) === typeOf(to.piece)) || null;
    if (!from) {
      let best = null;
      let bestDist = 99;
      for (const item of pool) {
        const a = squareToCoords(item.sq);
        const dist = Math.abs(a.file - toCoord.file) + Math.abs(a.rank - toCoord.rank);
        if (dist < bestDist) { bestDist = dist; best = item; }
      }
      from = best;
    }
    if (!from) return null;
    if (from.sq === to.sq) return null;

    const captured = removed.find(item => item.sq !== from.sq) || null;
    const fromCoord = squareToCoords(from.sq);

    // King moves two files sideways: castling
    if (typeOf(from.piece) === 'k' && Math.abs(toCoord.file - fromCoord.file) === 2) {
      return { type: 'castle', from: from.sq, to: to.sq, movedPiece: from.piece, captured: null };
    }

    return { type: 'normal', from: from.sq, to: to.sq, movedPiece: from.piece, captured };
  }

  // Two pieces appear (king and rook) and the king disappears: castling seen in one step
  if (added.length === 2 && removed.length >= 1) {
    const kingRemoved = removed.find(item => typeOf(item.piece) === 'k');
    if (!kingRemoved) return null;
    const kingColor = colorOf(kingRemoved.piece);
    const kingAdded = added.find(item => typeOf(item.piece) === 'k' && colorOf(item.piece) === kingColor);
    const rookAdded = added.find(item => typeOf(item.piece) === 'r' && colorOf(item.piece) === kingColor);
    if (!kingAdded || !rookAdded) return null;
    return { type: 'castle', from: kingRemoved.sq, to: kingAdded.sq, movedPiece: kingRemoved.piece, captured: null };
  }

  return null;
}

function applyMoveToState(state, change, newMap, newBoardPart) {
  const movedType = typeOf(change.movedPiece);
  const movedColor = colorOf(change.movedPiece);
  const fromCoord = squareToCoords(change.from);
  const toCoord = squareToCoords(change.to);
  const capturedSq = change.captured ? change.captured.sq : null;
  const isCapture = !!change.captured;
  const isCastle = change.type === 'castle' || (movedType === 'k' && Math.abs(toCoord.file - fromCoord.file) === 2);

  function clearRights(chars) {
    if (state.castling === '-') return;
    const next = state.castling.split('').filter(c => !chars.includes(c)).join('');
    state.castling = next || '-';
  }

  // Castling rights: king move, rook move, or a rook taken on a corner
  if (movedType === 'k') clearRights(movedColor === 'w' ? 'KQ' : 'kq');
  if (change.from === 'h1' || capturedSq === 'h1') clearRights('K');
  if (change.from === 'a1' || capturedSq === 'a1') clearRights('Q');
  if (change.from === 'h8' || capturedSq === 'h8') clearRights('k');
  if (change.from === 'a8' || capturedSq === 'a8') clearRights('q');

  // En passant target square
  let ep = '-';
  if (movedType === 'p' && fromCoord.file === toCoord.file && Math.abs(toCoord.rank - fromCoord.rank) === 2) {
    ep = FILES[fromCoord.file] + ((fromCoord.rank + toCoord.rank) / 2);
  }
  state.ep = ep;

  // Halfmove and fullmove counters
  state.halfmove = (movedType === 'p' || isCapture) ? 0 : state.halfmove + 1;
  if (movedColor === 'b') state.fullmove += 1;

  // Board
  if (isCastle) {
    const backRank = movedColor === 'w' ? '1' : '8';
    const rookFrom = toCoord.file === 6 ? 'h' + backRank : 'a' + backRank;
    const rookTo = toCoord.file === 6 ? 'f' + backRank : 'd' + backRank;
    const map = Object.assign({}, state.map);
    delete map[change.from];
    map[change.to] = change.movedPiece;
    const rookPiece = map[rookFrom] || (movedColor === 'w' ? 'R' : 'r');
    delete map[rookFrom];
    map[rookTo] = rookPiece;
    state.map = map;
    state.boardPart = boardMapToFen(map);
  } else {
    state.map = newMap;
    state.boardPart = newBoardPart;
  }

  state.sideToMove = movedColor === 'w' ? 'b' : 'w';
}

// ---------- Page reading ----------

const SAN_PATTERN = /^(?:O-O(?:-O)?|0-0(?:-0)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?$/;

function isInVariation(el) {
  let p = el.parentElement;
  while (p) {
    if (p.classList && (p.classList.contains('variation') || p.classList.contains('variation-line'))) return true;
    p = p.parentElement;
  }
  return false;
}

function getMoveCountFromMoveList() {
  const selectors = [
    '.move-list .move',
    '.vertical-move-list .move',
    '.play-controller-moves .move',
    '.main-line-moves .move',
    'wc-simple-move-list .move'
  ];
  for (const sel of selectors) {
    const nodes = document.querySelectorAll(sel);
    if (nodes.length === 0) continue;
    let count = 0;
    for (const node of nodes) {
      if (isInVariation(node)) continue;
      const text = (node.textContent || '').trim();
      if (text && SAN_PATTERN.test(text)) count += 1;
    }
    if (count > 0) return count;
  }
  if (isLichess()) return countLichessMoves();
  return null;
}

// Count the main-line plies on a Lichess page.
function countLichessMoves() {
  const selectors = ['.tview2 move', '.round__app app > *', 'l4x kwdb'];
  for (const sel of selectors) {
    const nodes = document.querySelectorAll(sel);
    if (nodes.length === 0) continue;
    let count = 0;
    for (const node of nodes) {
      const text = (node.textContent || '').trim();
      if (!text || text.length > 8) continue;
      if (SAN_PATTERN.test(text)) count += 1;
    }
    if (count > 0) return count;
  }
  return null;
}

function detectSideToMove(chessboard, boardPart, playerColour) {
  // Lichess: the running clock belongs to the side to move.
  if (isLichess()) {
    const lichessSide = detectLichessSideToMove();
    if (lichessSide) return lichessSide;
  }

  // Method 1: count the moves in the move list. Even = White, odd = Black.
  const count = getMoveCountFromMoveList();
  if (count !== null) {
    const side = count % 2 === 0 ? 'w' : 'b';
    console.log('[ChessCheat] Side to move from move list:', side, '(plies:', count + ')');
    return side;
  }

  // Method 2: the running clock shows whose turn it is
  const clockTop = document.querySelector('.clock-top, .clock.cw-top, [class*="clock-top"]');
  const clockBottom = document.querySelector('.clock-bottom, .clock.cw-bottom, [class*="clock-bottom"]');
  if (clockTop && clockBottom) {
    const topActive = clockTop.classList.contains('active') ||
      clockTop.classList.contains('clock-running') ||
      clockTop.getAttribute('data-turn') === 'white';
    const bottomActive = clockBottom.classList.contains('active') ||
      clockBottom.classList.contains('clock-running') ||
      clockBottom.getAttribute('data-turn') === 'black';
    if (topActive !== bottomActive) {
      // The top clock belongs to the opponent of the player
      if (playerColour === 'w') return topActive ? 'b' : 'w';
      return topActive ? 'w' : 'b';
    }
  }

  // Method 3: a turn marker on the page
  const turnNodes = document.querySelectorAll('[data-turn]');
  for (const node of turnNodes) {
    const turn = (node.getAttribute('data-turn') || '').toLowerCase();
    if (turn.includes('white')) return 'w';
    if (turn.includes('black')) return 'b';
  }

  // Method 4: the starting position is White to move
  if (boardPart === STARTING_FEN_PART) return 'w';
  return playerColour;
}

function isVisible(el) {
  if (!el || !el.getClientRects) return false;
  return el.getClientRects().length > 0;
}

function isGameOver() {
  const selectors = [
    '.game-over-modal',
    '.game-over-modal-content',
    '.result-modal',
    'wc-game-over-modal',
    '.board-modal-container .game-over',
    '[class*="game-over"]'
  ];
  if (isLichess()) {
    selectors.push('.result-wrap', '.follow-up', '.rclock.outoftime');
  }
  for (const sel of selectors) {
    const nodes = document.querySelectorAll(sel);
    for (const node of nodes) {
      if (isVisible(node)) return true;
    }
  }
  return false;
}

// ---------- Engine ----------

function showPanelError(message) {
  const bestMoveDisplay = document.getElementById('cc-best-move');
  if (bestMoveDisplay) {
    bestMoveDisplay.classList.remove('calculating', 'ready', 'promo', 'cc-pop');
    bestMoveDisplay.classList.add('error');
    bestMoveDisplay.textContent = message;
  }
  const statusText = document.getElementById('cc-status-text');
  if (statusText) statusText.textContent = 'Error';
  setMiniMoveText('Error');
}

function stopEngine() {
  engineReady = false;
  engineSearching = false;
  stopSent = false;
  pendingRequest = false;
  if (engineHandshakeTimer) {
    clearTimeout(engineHandshakeTimer);
    engineHandshakeTimer = null;
  }
  if (engine) {
    try { engine.terminate(); } catch (err) {}
    engine = null;
  }
  if (engineBlobUrl) {
    URL.revokeObjectURL(engineBlobUrl);
    engineBlobUrl = null;
  }
}

function getRuntime() {
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) return chrome.runtime;
  if (typeof browser !== 'undefined' && browser.runtime && browser.runtime.getURL) return browser.runtime;
  return null;
}

// Send the strength limit to the engine. Call this only when it is not searching.
function sendStrengthOptions() {
  if (!engine) return;
  try {
    if (eloLimit === null) {
      engine.postMessage('setoption name UCI_LimitStrength value false');
    } else {
      engine.postMessage('setoption name UCI_LimitStrength value true');
      engine.postMessage(`setoption name UCI_Elo value ${eloLimit}`);
    }
  } catch (err) {}
}

// Apply a new strength right away if an analysis is running.
function applyEloChange() {
  if (!engine || !engineReady) return;
  if (engineSearching) {
    if (hackRunning) requestEngineAnalysis();
    return;
  }
  sendStrengthOptions();
  if (hackRunning) requestEngineAnalysis();
}

function sendEngineRequest() {
  if (!engine || !engineReady || !gameState) return;
  const fen = buildFenFromState(gameState);
  sendStrengthOptions();
  pendingRequest = false;
  engineSearching = true;
  stopSent = false;
  lastPvDepth = -1;
  lastScoreDepth = -1;
  engine.postMessage(`position fen ${fen}`);
  engine.postMessage(`go depth ${globalDepth}`);
  console.log('[ChessCheat] Analyzing - FEN:', fen, '| Depth:', globalDepth);
}

function requestEngineAnalysis() {
  if (!gameState) return;
  lastPvDepth = -1;
  lastScoreDepth = -1;
  pendingRequest = true;
  if (!engine || !engineReady) return;
  if (engineSearching) {
    // Stop the search that is running. Its bestmove is dropped, then the
    // newest position or depth starts at once.
    if (!stopSent) {
      stopSent = true;
      try { engine.postMessage('stop'); } catch (err) {}
    }
    return;
  }
  sendEngineRequest();
}

async function setupEngine() {
  engineReady = false;
  engineSearching = false;
  stopSent = false;
  pendingRequest = false;
  lastPvDepth = -1;
  lastScoreDepth = -1;

  const runtime = getRuntime();
  if (!runtime) {
    showPanelError('The chess engine is not available.');
    return false;
  }

  // A content script cannot start a Worker from an extension URL on a web page.
  // Load the engine files and start a Worker from a blob URL instead.
  // The Stockfish 19 worker reads the WASM file path from the URL hash.
  const engineJsUrl = runtime.getURL('engine/stockfish-19-lite-single.js');
  const engineWasmUrl = runtime.getURL('engine/stockfish-19-lite-single.wasm');
  let thisWorker = null;
  try {
    const response = await fetch(engineJsUrl);
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const source = await response.text();
    engineBlobUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    engine = new Worker(engineBlobUrl + '#' + encodeURIComponent(engineWasmUrl));
    thisWorker = engine;
  } catch (err) {
    console.log('[ChessCheat] Engine load error:', err);
    showPanelError('Could not load the chess engine.');
    return false;
  }

  let supportedOptions = {};
  let handshakeDone = false;

  engineHandshakeTimer = setTimeout(() => {
    if (!handshakeDone && engine) {
      stopAnalysis();
      updateUIState(false);
      showPanelError('The chess engine did not respond.');
    }
  }, 8000);

  engine.onerror = function () {
    if (engine !== thisWorker) return;
    stopAnalysis();
    updateUIState(false);
    showPanelError('The chess engine failed to load.');
  };

  engine.onmessage = function (event) {
    // Ignore messages from an engine that was already stopped or replaced
    if (engine !== thisWorker) return;
    const data = event.data;
    if (typeof data !== 'string') return;

    if (data.startsWith('option name ')) {
      const match = data.match(/^option name (.+?) type /);
      if (match) {
        const maxMatch = data.match(/ max (\d+)/);
        supportedOptions[match[1]] = maxMatch ? parseInt(maxMatch[1], 10) : 0;
      }
      return;
    }

    if (data === 'uciok') {
      // Turn on the engine options it supports (best effort)
      if ((supportedOptions['Hash'] || 0) >= 128) engine.postMessage('setoption name Hash value 128');
      if ((supportedOptions['Threads'] || 0) > 1) engine.postMessage('setoption name Threads value 2');
      engine.postMessage('isready');
      return;
    }

    if (data === 'readyok') {
      handshakeDone = true;
      if (engineHandshakeTimer) {
        clearTimeout(engineHandshakeTimer);
        engineHandshakeTimer = null;
      }
      engineReady = true;
      sendStrengthOptions();
      if (pendingRequest) sendEngineRequest();
      return;
    }

    if (data.startsWith('info')) {
      if (pendingRequest) return;
      const depthMatch = data.match(/ depth (\d+)/);
      const depth = depthMatch ? parseInt(depthMatch[1], 10) : 0;

      if (data.includes('score') && depth >= lastScoreDepth) {
        const mateMatch = data.match(/score mate (-?\d+)/);
        const cpMatch = data.match(/score cp (-?\d+)/);
        if (mateMatch || cpMatch) {
          lastScoreDepth = depth;
          const side = gameState ? gameState.sideToMove : 'w';
          if (mateMatch) updateEvalBarMate(parseInt(mateMatch[1], 10), side);
          else updateEvalBar(parseInt(cpMatch[1], 10) / 100, side);
        }
      }

      if (data.includes(' pv ') && depth >= lastPvDepth) {
        const pvMatch = data.match(/ pv (.+)$/);
        if (pvMatch) {
          lastPvDepth = depth;
          const moves = pvMatch[1].trim().split(/\s+/).filter(Boolean).slice(0, 5);
          updatePvDisplay(moves);
        }
      }
      return;
    }

    if (data.startsWith('bestmove')) {
      engineSearching = false;
      stopSent = false;
      // A newer request was queued while this search ran. Drop this result
      // and search the newest position at once.
      if (pendingRequest) {
        sendEngineRequest();
        return;
      }
      const parts = data.split(' ');
      const bestMove = parts[1];
      const bestMoveDisplay = document.getElementById('cc-best-move');

      if (!bestMove || bestMove === '(none)') {
        currentBestMove = null;
        if (bestMoveDisplay) {
          bestMoveDisplay.textContent = 'No legal move';
          bestMoveDisplay.classList.remove('calculating', 'ready', 'promo', 'cc-pop', 'error');
        }
        clearHighlights();
        updatePromotionBox(null);
        setMiniMoveText('—');
        updatePromotionPickerUI();
        return;
      }

      currentBestMove = bestMove;
      const moveText = formatMoveForDisplay(bestMove);
      if (bestMoveDisplay) {
        bestMoveDisplay.textContent = moveText;
        bestMoveDisplay.classList.remove('calculating', 'cc-pop', 'error');
        bestMoveDisplay.classList.add('ready');
        bestMoveDisplay.classList.toggle('promo', bestMove.length >= 5);
        void bestMoveDisplay.offsetWidth;
        bestMoveDisplay.classList.add('cc-pop');
      }
      setMiniMoveText(moveText);
      updatePromotionBox(bestMove);
      updatePromotionPickerUI();
      console.log('[ChessCheat] Best move:', bestMove);

      const squares = uciToSquares(bestMove);
      if (squares) {
        applyHighlights(squares.from, squares.to, playerIsBlack);
        console.log('[ChessCheat] Highlight applied - from:', squares.from, 'to:', squares.to, '| Flipped:', playerIsBlack);
      }
    }
  };

  engine.postMessage('uci');
  return true;
}

// Create panel HTML
function createPanelHTML() {
  return `
    <div class="cc-header">
      <div class="cc-logo">
        <div class="cc-logo-icon"><img src="${getRuntime() ? getRuntime().getURL('icon.png') : 'icon.png'}" alt="Logo" /></div>
        <div class="cc-logo-text">Rook<span>fish</span></div>
        <span class="cc-mini-move" id="cc-mini-move">—</span>
      </div>
      <div class="cc-header-right">
        <div class="cc-player-indicator" id="cc-player-indicator" title="Your color">
          <span class="cc-piece">♔</span>
          <span class="cc-color-text">White</span>
        </div>
      </div>
      <button class="cc-min-btn" id="cc-min-btn" type="button" title="Minimize panel" aria-label="Minimize panel" aria-expanded="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 15 12 9 18 15"></polyline></svg>
      </button>
    </div>

    <div class="cc-body">
      <div class="cc-toggle-wrapper">
        <button class="cc-toggle start" id="cc-toggle-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polygon points="5 3 19 12 5 21 5 3"></polygon>
          </svg>
          <span id="cc-toggle-text">Start Analysis</span>
        </button>
      </div>

      <div class="cc-depth-control">
        <div class="cc-control-label">
          <span>Analysis Depth</span>
          <div class="cc-depth-value" id="cc-depth-display">${globalDepth}</div>
        </div>
        <div class="cc-slider-container">
          <div class="cc-slider-fill" id="cc-slider-fill" style="width: ${(globalDepth / 40) * 100}%"></div>
          <input type="range" class="cc-slider" id="cc-depth-slider" min="1" max="40" value="${globalDepth}">
        </div>
        <div class="cc-depth-hints">
          <span>Fast</span>
          <span>Accurate</span>
        </div>
      </div>

      <div class="cc-depth-control">
        <div class="cc-control-label">
          <span>Engine Elo</span>
          <div class="cc-elo-right">
            <div class="cc-depth-value" id="cc-elo-display">Full</div>
            <button class="cc-reset-btn" id="cc-elo-reset" type="button" title="Use full strength">Reset</button>
          </div>
        </div>
        <div class="cc-slider-container">
          <div class="cc-slider-fill" id="cc-elo-fill" style="width: 100%"></div>
          <input type="range" class="cc-slider" id="cc-elo-slider" min="${ELO_MIN}" max="${ELO_MAX}" step="${ELO_STEP}" value="${ELO_MAX}">
        </div>
        <div class="cc-depth-hints">
          <span>${ELO_MIN} (weaker)</span>
          <span>Full strength</span>
        </div>
      </div>

      <div class="cc-move-display">
        <div class="cc-move-header">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="16" y1="13" x2="8" y2="13"></line>
            <line x1="16" y1="17" x2="8" y2="17"></line>
          </svg>
          <span>Best Move</span>
        </div>
        <div class="cc-promo-box" id="cc-promo-box" style="display: none;">
          <span class="cc-promo-piece" id="cc-promo-piece">♕</span>
          <div class="cc-promo-info">
            <span class="cc-promo-title">Promote to</span>
            <span class="cc-promo-name" id="cc-promo-name">Queen</span>
          </div>
        </div>
        <div class="cc-best-move calculating" id="cc-best-move">
          Waiting...
        </div>

        <div class="cc-eval-container">
          <div class="cc-eval-bar">
            <div class="cc-eval-fill" id="cc-eval-fill" style="width: 50%"></div>
            <span class="cc-eval-value" id="cc-eval-value">0.0</span>
          </div>
        </div>

        <div class="cc-line">
          <span class="cc-line-label">Line</span>
          <span class="cc-line-moves" id="cc-line-moves">-</span>
        </div>
      </div>
    </div>

    <div class="cc-footer">
      <div class="cc-footer-text">
        <span>Powered by <strong>Stockfish 19</strong></span>
        <span class="cc-footer-note">Analysis only. Do not use in rated games.</span>
      </div>
      <div class="cc-status-badge" id="cc-status">
        <span class="dot"></span>
        <span id="cc-status-text">Ready</span>
      </div>
    </div>
  `;
}

// Update UI state
function updateUIState(isRunning) {
  const btn = document.getElementById('cc-toggle-btn');
  const status = document.getElementById('cc-status');
  const statusText = document.getElementById('cc-status-text');
  const bestMove = document.getElementById('cc-best-move');

  updatePromotionBox(null);

  if (isRunning) {
    btn.classList.remove('start');
    btn.classList.add('stop');
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <rect x="6" y="4" width="4" height="16"></rect>
        <rect x="14" y="4" width="4" height="16"></rect>
      </svg>
      <span id="cc-toggle-text">Stop Analysis</span>
    `;
    status.classList.add('active');
    statusText.textContent = 'Active';
    bestMove.classList.remove('ready', 'promo', 'cc-pop', 'error');
    bestMove.classList.add('calculating');
    bestMove.textContent = 'Calculating...';
    updatePvDisplay([]);
    setMiniMoveText('...');
  } else {
    btn.classList.remove('stop');
    btn.classList.add('start');
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <polygon points="5 3 19 12 5 21 5 3"></polygon>
      </svg>
      <span id="cc-toggle-text">Start Analysis</span>
    `;
    status.classList.remove('active');
    statusText.textContent = 'Ready';
    bestMove.classList.remove('calculating', 'ready', 'promo', 'cc-pop', 'error');
    bestMove.textContent = 'Waiting...';
    updatePvDisplay([]);
    setMiniMoveText('—');
  }
}

// Turn a UCI move like "g1f3" or "a7a8q" into board coordinates.
function uciToSquares(move) {
  if (!move || move.length < 4) return null;
  const fileMap = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8 };
  const fromFile = fileMap[move[0]];
  const toFile = fileMap[move[2]];
  const fromRank = parseInt(move[1], 10);
  const toRank = parseInt(move[3], 10);
  if (!fromFile || !toFile || !fromRank || !toRank) return null;
  return { from: [fromFile, fromRank], to: [toFile, toRank] };
}

// Clear all highlights and the arrow
function clearHighlights() {
  document.querySelectorAll(".cheat-highlight, .cc-move-arrow").forEach((element) => {
    element.remove();
  });
}

// Make the arrow SVG. fromLeft/fromTop/toLeft/toTop are board percentages (0-100).
function buildMoveArrow(fromLeft, fromTop, toLeft, toTop) {
  const NS = 'http://www.w3.org/2000/svg';
  const SQUARE = 12.5;
  const fx = fromLeft + SQUARE / 2;
  const fy = fromTop + SQUARE / 2;
  const tx = toLeft + SQUARE / 2;
  const ty = toTop + SQUARE / 2;
  const dx = tx - fx;
  const dy = ty - fy;
  const length = Math.hypot(dx, dy);
  if (length < 1) return null;

  const ux = dx / length;
  const uy = dy / length;
  const px = -uy;
  const py = ux;

  // The tip stops a little before the middle of the target square, so the
  // piece on that square stays visible.
  const tipX = tx - ux * 2.5;
  const tipY = ty - uy * 2.5;
  const headLength = 4.4;
  const halfWidth = 2.2;
  const baseX = tipX - ux * headLength;
  const baseY = tipY - uy * headLength;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'cc-move-arrow');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');

  const n = (v) => v.toFixed(2);
  const add = (name, attrs, parent) => {
    const el = document.createElementNS(NS, name);
    for (const key in attrs) el.setAttribute(key, attrs[key]);
    (parent || svg).appendChild(el);
    return el;
  };

  // Red gradient that runs from the start square to the arrow tip.
  const gradId = 'cc-arrow-grad-' + (++arrowGradientSeq);
  const grad = add('linearGradient', {
    id: gradId,
    gradientUnits: 'userSpaceOnUse',
    x1: n(fx), y1: n(fy), x2: n(tipX), y2: n(tipY)
  }, add('defs', {}));
  [['0', '#ff7373'], ['0.55', '#ef4444'], ['1', '#c81e1e']].forEach(([offset, color]) =>
    add('stop', { offset: offset, 'stop-color': color }, grad));

  const triangle = (tX, tY, bX, bY, width) =>
    `${n(tX)},${n(tY)} ${n(bX + px * width)},${n(bY + py * width)} ${n(bX - px * width)},${n(bY - py * width)}`;

  // Thin dark-red outline under the arrow, so it reads on light and dark squares.
  const outTipX = tipX + ux * 0.45;
  const outTipY = tipY + uy * 0.45;
  const outBaseX = baseX - ux * 0.3;
  const outBaseY = baseY - uy * 0.3;
  add('path', { d: `M ${n(fx)} ${n(fy)} L ${n(outBaseX)} ${n(outBaseY)}`, pathLength: '1', class: 'cc-arrow-outline-line' });
  add('polygon', { points: triangle(outTipX, outTipY, outBaseX, outBaseY, halfWidth + 0.55), class: 'cc-arrow-outline-head' });

  // Red gradient arrow on top.
  const stroke = `url(#${gradId})`;
  add('path', { d: `M ${n(fx)} ${n(fy)} L ${n(baseX)} ${n(baseY)}`, pathLength: '1', stroke: stroke, class: 'cc-arrow-shaft' });
  add('polygon', { points: triangle(tipX, tipY, baseX, baseY, halfWidth), fill: stroke, stroke: stroke, class: 'cc-arrow-head' });

  return svg;
}

// Apply highlights with animation
// boardFlipped: true if viewing from black's perspective
function applyHighlights(from, to, boardFlipped = false) {
  clearHighlights();

  const chessboard = getBoardElement();
  if (!chessboard) return;

  // Convert coordinates based on board orientation
  // Stockfish returns coordinates in white's perspective (a1 = bottom-left)
  // If board is flipped, we need to invert
  let fromX = from[0];
  let fromY = from[1];
  let toX = to[0];
  let toY = to[1];

  if (boardFlipped) {
    fromX = 9 - fromX;
    fromY = 9 - fromY;
    toX = 9 - toX;
    toY = 9 - toY;
  }

  // Position calculation: top-left is (0,0), each square is 12.5%
  const fromLeft = (fromX - 1) * 12.5;
  const fromTop = (8 - fromY) * 12.5;
  const toLeft = (toX - 1) * 12.5;
  const toTop = (8 - toY) * 12.5;

  const fromHighlight = document.createElement("div");
  fromHighlight.className = "cheat-highlight from-square";
  fromHighlight.style.cssText = `left: ${fromLeft}%; top: ${fromTop}%; width: 12.5%; height: 12.5%; opacity: 0;`;

  const toHighlight = document.createElement("div");
  toHighlight.className = "cheat-highlight to-square";
  toHighlight.style.cssText = `left: ${toLeft}%; top: ${toTop}%; width: 12.5%; height: 12.5%; opacity: 0;`;

  chessboard.appendChild(fromHighlight);
  chessboard.appendChild(toHighlight);

  // Arrow from the piece that moves to the square where it should go
  const arrow = buildMoveArrow(fromLeft, fromTop, toLeft, toTop);
  if (arrow) chessboard.appendChild(arrow);

  // Trigger the fade in
  requestAnimationFrame(() => {
    fromHighlight.style.opacity = '1';
    toHighlight.style.opacity = '1';
  });
}

// Update eval bar
function updateEvalBar(evalScore, sideToMove = 'w') {
  const evalFill = document.getElementById('cc-eval-fill');
  const evalValue = document.getElementById('cc-eval-value');

  if (evalFill && evalValue) {
    const whiteEvalScore = sideToMove === 'b' ? -evalScore : evalScore;
    // Convert eval to percentage (assuming +/- 10 is mate)
    const normalizedScore = Math.max(-10, Math.min(10, whiteEvalScore));
    const whitePercent = 50 + (normalizedScore / 10) * 50;

    evalFill.style.width = `${whitePercent}%`;

    if (whiteEvalScore > 0) {
      evalValue.textContent = `+${whiteEvalScore.toFixed(1)}`;
    } else {
      evalValue.textContent = whiteEvalScore.toFixed(1);
    }
  }
}

// Update eval bar for a mate score
function updateEvalBarMate(mateInPlies, sideToMove = 'w') {
  const evalFill = document.getElementById('cc-eval-fill');
  const evalValue = document.getElementById('cc-eval-value');
  if (!evalFill || !evalValue) return;
  const whiteMate = sideToMove === 'b' ? -mateInPlies : mateInPlies;
  evalFill.style.width = whiteMate > 0 ? '100%' : '0%';
  evalValue.textContent = `M${Math.abs(whiteMate)}`;
}

// Show the main line from the engine
function updatePvDisplay(uciMoves) {
  const lineMoves = document.getElementById('cc-line-moves');
  if (!lineMoves) return;
  if (!uciMoves || uciMoves.length === 0) {
    lineMoves.textContent = '-';
    return;
  }
  lineMoves.textContent = uciMoves.map(m => formatMoveForDisplay(m, true)).join('  ');
}

// Main analysis function
async function startAnalysis() {
  const chessboard = getBoardElement();
  if (!chessboard) {
    return { status: false, error: 'Chess board not found. Open a game on chess.com or lichess.org.' };
  }

  // Detect player color. detectBoardFlipped checks the flipped class,
  // data-color, orientation and the is-white / is-black classes.
  const classList = Array.from(chessboard.classList);
  const dataColor = chessboard.getAttribute('data-color');
  const orientation = chessboard.getAttribute('orientation');
  const isPlayerBlack = detectBoardFlipped(chessboard);
  let player_colour = isPlayerBlack ? "b" : "w";
  console.log('[ChessCheat] Detection - Classes:', classList.filter(c => !c.startsWith('square-')).join(', '));
  console.log('[ChessCheat] Detection - data-color:', dataColor, '| orientation:', orientation);
  console.log('[ChessCheat] Player color:', player_colour, '| isPlayerBlack:', isPlayerBlack);

  // Update UI player indicator
  updatePlayerIndicator(isPlayerBlack);
  playerIsBlack = isPlayerBlack;

  const initialFenPart = getFenString();
  const initialMap = parseBoard(initialFenPart);
  if (!initialMap) {
    return { status: false, error: 'Could not read the board.' };
  }

  const side = detectSideToMove(chessboard, initialFenPart, player_colour);
  lastUnmatchedBoardPart = null;
  resyncState(initialFenPart, initialMap, side);
  console.log('[ChessCheat] Start FEN:', buildFenFromState(gameState));

  // Initialize the chess engine
  stopEngine();
  if (!(await setupEngine())) {
    return { status: false, error: 'Could not start the chess engine.' };
  }

  // Watch the board for moves and for the end of the game
  getPlays = setInterval(() => {
    if (isGameOver()) {
      stopAnalysis();
      updateUIState(false);
      const statusText = document.getElementById('cc-status-text');
      if (statusText) statusText.textContent = 'Game over';
      const bestMoveDisplay = document.getElementById('cc-best-move');
      if (bestMoveDisplay) {
        bestMoveDisplay.classList.remove('calculating', 'ready', 'promo', 'cc-pop');
        bestMoveDisplay.textContent = 'Game over';
      }
      setMiniMoveText('Game over');
      console.log('[ChessCheat] Game over - analysis stopped');
      return;
    }

    updatePromotionPickerUI();

    // If the player flips the board, move the marks to the right squares
    const boardNow = getBoardElement() || chessboard;
    const flippedNow = detectBoardFlipped(boardNow);
    if (flippedNow !== playerIsBlack) {
      playerIsBlack = flippedNow;
      updatePlayerIndicator(flippedNow);
      const squares = uciToSquares(currentBestMove);
      if (squares) applyHighlights(squares.from, squares.to, playerIsBlack);
      else clearHighlights();
    }

    const newBoardPart = getFenString();
    if (!newBoardPart) return;
    const newMap = parseBoard(newBoardPart);
    if (!newMap) return;

    // No change on the board
    if (newBoardPart === gameState.boardPart) {
      lastUnmatchedBoardPart = null;
      // Correct the side to move if the move list gives a better answer
      const count = getMoveCountFromMoveList();
      if (count !== null) {
        const expected = count % 2 === 0 ? 'w' : 'b';
        if (expected !== gameState.sideToMove) {
          gameState.sideToMove = expected;
          requestEngineAnalysis();
        }
      }
      return;
    }

    // The board changed
    const change = detectMoveChanges(gameState.map, newMap);
    if (change) {
      lastUnmatchedBoardPart = null;
      applyMoveToState(gameState, change, newMap, newBoardPart);
    } else {
      // A board in motion (drag or animation) does not match a full move.
      // Reset the position only when the same unknown board stays for 2 checks.
      if (lastUnmatchedBoardPart !== newBoardPart) {
        lastUnmatchedBoardPart = newBoardPart;
        return;
      }
      lastUnmatchedBoardPart = null;
      resyncState(newBoardPart, newMap, detectSideToMove(chessboard, newBoardPart, player_colour));
      console.log('[ChessCheat] Board reset - new FEN:', buildFenFromState(gameState));
    }

    // Keep the side to move in line with the move list when possible
    const count = getMoveCountFromMoveList();
    if (count !== null) {
      gameState.sideToMove = count % 2 === 0 ? 'w' : 'b';
    }

    console.log('[ChessCheat] Move detected - FEN:', buildFenFromState(gameState));

    // The old answer belongs to the previous position. Drop it with its marks.
    currentBestMove = null;
    updatePromotionBox(null);

    const bestMoveDisplay = document.getElementById('cc-best-move');
    if (bestMoveDisplay) {
      bestMoveDisplay.textContent = 'Calculating...';
      bestMoveDisplay.classList.add('calculating');
      bestMoveDisplay.classList.remove('ready', 'cc-pop', 'error');
    }
    setMiniMoveText('...');
    const pvLine = document.getElementById('cc-line-moves');
    if (pvLine) pvLine.textContent = '-';

    clearHighlights();
    requestEngineAnalysis();
  }, 200);

  return { status: true };
}

// Format move for display (e.g., "e2e4" -> "e2 → e4")
const PROMOTION_NAMES = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' };

function formatMoveForDisplay(move, short = false) {
  if (move.length >= 4) {
    const base = `${move.substring(0, 2)} → ${move.substring(2, 4)}`;
    if (move.length >= 5) {
      const piece = move[4].toLowerCase();
      if (PROMOTION_NAMES[piece]) {
        if (short) return `${base}=${piece.toUpperCase()}`;
        return `${base} = ${PROMOTION_NAMES[piece]}`;
      }
    }
    return base;
  }
  return move;
}

// ---------- Promotion display ----------

const PROMO_SYMBOLS = {
  w: { q: '♕', r: '♖', b: '♗', n: '♘' },
  b: { q: '♛', r: '♜', b: '♝', n: '♞' }
};
const PROMO_WORDS = { queen: 'q', rook: 'r', bishop: 'b', knight: 'n' };

// Small header text that shows the best move while the panel is minimized.
function setMiniMoveText(text) {
  const mini = document.getElementById('cc-mini-move');
  if (mini) mini.textContent = text || '—';
}

// Collapse or expand the panel. The choice is saved for the next visit.
function setMinimized(panel, minimized, save = true) {
  if (!panel) return;
  panel.classList.toggle('cc-minimized', minimized);
  const btn = document.getElementById('cc-min-btn');
  if (btn) {
    const label = minimized ? 'Expand panel' : 'Minimize panel';
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('aria-expanded', minimized ? 'false' : 'true');
  }
  if (save) saveSettings({ minimized: !!minimized });
}

// True when the board is shown from Black's side.
function detectBoardFlipped(chessboard) {
  if (!chessboard) return false;
  // Lichess: the orientation class sits on the .cg-wrap around cg-board.
  const cgWrap = chessboard.closest ? chessboard.closest('.cg-wrap') : null;
  if (cgWrap) {
    if (cgWrap.classList.contains('orientation-black')) return true;
    if (cgWrap.classList.contains('orientation-white')) return false;
  }
  let flipped = chessboard.classList.contains('flipped');
  const dataColor = chessboard.getAttribute('data-color');
  if (dataColor === 'black') flipped = true;
  else if (dataColor === 'white') flipped = false;
  const orientation = chessboard.getAttribute('orientation');
  if (orientation === 'black') flipped = true;
  else if (orientation === 'white') flipped = false;
  const classes = Array.from(chessboard.classList);
  if (classes.some(c => c.includes('is-white'))) flipped = false;
  else if (classes.some(c => c.includes('is-black'))) flipped = true;
  return flipped;
}

// Update the player color chip in the header.
function updatePlayerIndicator(isBlack) {
  const playerIndicator = document.getElementById('cc-player-indicator');
  if (!playerIndicator) return;
  const colorText = playerIndicator.querySelector('.cc-color-text');
  const pieceIcon = playerIndicator.querySelector('.cc-piece');
  if (!colorText || !pieceIcon) return;
  playerIndicator.classList.remove('white', 'black');
  if (isBlack) {
    playerIndicator.classList.add('black');
    pieceIcon.textContent = '♚';
    colorText.textContent = 'Black';
  } else {
    playerIndicator.classList.add('white');
    pieceIcon.textContent = '♔';
    colorText.textContent = 'White';
  }
}

// Show or hide the "Promote to" box in the panel.
function updatePromotionBox(bestMove) {
  const box = document.getElementById('cc-promo-box');
  if (!box) return;
  const letter = bestMove && bestMove.length >= 5 ? bestMove[4].toLowerCase() : null;
  if (!letter || !PROMOTION_NAMES[letter]) {
    box.style.display = 'none';
    return;
  }
  const from = bestMove.substring(0, 2);
  const pawn = gameState && gameState.map ? gameState.map[from] : null;
  const color = pawn ? colorOf(pawn) : 'w';
  const pieceEl = document.getElementById('cc-promo-piece');
  const nameEl = document.getElementById('cc-promo-name');
  if (pieceEl) pieceEl.textContent = PROMO_SYMBOLS[color][letter];
  if (nameEl) nameEl.textContent = PROMOTION_NAMES[letter];
  box.style.display = 'flex';
}

// Read the piece that a promotion picker node shows (color and type letter).
function readPromoPieceInfo(node) {
  let color = null;
  let type = null;
  const classes = node.classList ? Array.from(node.classList) : [];
  for (const c of classes) {
    const m = /^([wb])([qrbn])$/.exec(c);
    if (m) { color = m[1]; type = m[2]; break; }
    const word = /(queen|rook|bishop|knight)/i.exec(c);
    if (word && !type) type = PROMO_WORDS[word[1].toLowerCase()];
    const cm = /(^|[-_])(white|black)($|[-_])/i.exec(c);
    if (cm && !color) color = cm[2][0].toLowerCase();
  }
  const attrs = ['data-piece', 'data-cy', 'data-promotion', 'aria-label', 'title'];
  for (const name of attrs) {
    const value = (node.getAttribute && node.getAttribute(name)) || '';
    if (!value) continue;
    const text = value.trim().toLowerCase();
    const pm = /^([wb])([qrbn])$/.exec(text);
    if (pm) { color = color || pm[1]; type = type || pm[2]; continue; }
    const word = /(queen|rook|bishop|knight)/i.exec(text);
    if (word && !type) type = PROMO_WORDS[word[1].toLowerCase()];
    const cm = /(white|black)/i.exec(text);
    if (cm && !color) color = cm[1][0].toLowerCase();
  }
  return { color, type };
}

// Find the visible piece tiles of the chess.com promotion picker.
function getPromoPickerPieces() {
  const quick = document.querySelector('.promotion-piece, .promotion-window, [class*="promotion-window"], [data-cy*="promotion"]');
  if (!quick) return [];
  const nodes = document.querySelectorAll('.promotion-piece, .promotion-window .piece, [class*="promotion"] .piece, [class*="promotion-window"] *, [data-cy*="promotion"]');
  const found = [];
  for (const node of nodes) {
    if (!isVisible(node)) continue;
    const info = readPromoPieceInfo(node);
    if (!info.type) continue;
    found.push({ el: node, color: info.color, type: info.type });
  }
  // Prefer the outer tile over a piece inside it.
  return found.filter(item => !found.some(other => other !== item && other.el.contains(item.el)));
}

function positionPromoLabel(label, tile, chessboard) {
  const t = tile.getBoundingClientRect();
  const b = chessboard ? chessboard.getBoundingClientRect() : t;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const gap = 8;
  const w = label.offsetWidth;
  const h = label.offsetHeight;
  // Put the label on the side of the tile that points toward the board center.
  const boardMid = b.left + b.width / 2;
  let left = t.left + t.width / 2 > boardMid ? t.left - gap - w : t.right + gap;
  let top = t.top + (t.height - h) / 2;
  left = Math.max(8, Math.min(vw - w - 8, left));
  top = Math.max(8, Math.min(vh - h - 8, top));
  label.style.left = `${left}px`;
  label.style.top = `${top}px`;
}

function clearPromotionPickerUI() {
  document.body.classList.remove('cc-promo-open');
  document.querySelectorAll('.cc-promo-best').forEach(el => el.classList.remove('cc-promo-best'));
  const label = document.getElementById('cc-promo-label');
  if (label) label.remove();
  promoPickerOpen = false;
}

// While the promotion picker is open: hide the blue squares, mark the best
// piece tile and show a "Best: Queen" label beside it.
function updatePromotionPickerUI() {
  const pieces = getPromoPickerPieces();
  if (pieces.length === 0) {
    if (promoPickerOpen) clearPromotionPickerUI();
    return;
  }
  promoPickerOpen = true;
  document.body.classList.add('cc-promo-open');

  document.querySelectorAll('.cc-promo-best').forEach(el => el.classList.remove('cc-promo-best'));
  const oldLabel = document.getElementById('cc-promo-label');
  if (oldLabel) oldLabel.remove();

  // The answer comes from the engine best move, only when it is a promotion
  // and the pawn for that move is still on the board.
  let bestType = null;
  let bestColor = null;
  if (currentBestMove && currentBestMove.length >= 5) {
    const letter = currentBestMove[4].toLowerCase();
    if (PROMOTION_NAMES[letter]) {
      const pawn = gameState && gameState.map ? gameState.map[currentBestMove.substring(0, 2)] : null;
      if (pawn && typeOf(pawn) === 'p') {
        bestType = letter;
        bestColor = colorOf(pawn);
      }
    }
  }
  if (!bestType) return;

  const tile = pieces.find(p => p.type === bestType && (!p.color || p.color === bestColor)) ||
    pieces.find(p => p.type === bestType);
  if (!tile) return;

  tile.el.classList.add('cc-promo-best');
  const label = document.createElement('div');
  label.id = 'cc-promo-label';
  label.className = 'cc-promo-label';
  const symbol = PROMO_SYMBOLS[bestColor || tile.color || 'w'][bestType];
  label.textContent = `${symbol} Best: ${PROMOTION_NAMES[bestType]}`;
  document.body.appendChild(label);
  positionPromoLabel(label, tile.el, getBoardElement());
}

// Stop analysis
function stopAnalysis() {
  hackRunning = false;
  currentBestMove = null;
  clearPromotionPickerUI();
  updatePromotionBox(null);

  if (getPlays) {
    clearInterval(getPlays);
    getPlays = null;
  }
  stopEngine();
  clearHighlights();
  updatePvDisplay([]);
  console.log('[ChessCheat] Analysis stopped');
}

function setupPanelDrag(panel) {
  const header = panel.querySelector('.cc-header');
  if (!header) return;

  // How fast the panel catches up to the pointer each 60 fps frame.
  // Lower values mean a longer, smoother glide.
  const GLIDE_EASE = 0.2;

  let drag = null;
  let glideFrame = null;
  let lastTime = null;
  let savedTransition = '';
  let curLeft = 0;
  let curTop = 0;
  let targetLeft = 0;
  let targetTop = 0;

  const clamp = (left, top) => {
    const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
    const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
    return {
      left: Math.max(0, Math.min(maxLeft, left)),
      top: Math.max(0, Math.min(maxTop, top))
    };
  };

  const saveNow = () => {
    saveSettings({ panelLeft: Math.round(targetLeft), panelTop: Math.round(targetTop) });
  };

  const endGlide = () => {
    panel.style.transition = savedTransition;
  };

  const tick = (now) => {
    const step = lastTime === null ? 16.67 : Math.min(now - lastTime, 50);
    lastTime = now;
    // Frame-rate independent easing toward the pointer target.
    const k = 1 - Math.pow(1 - GLIDE_EASE, step / 16.67);
    curLeft += (targetLeft - curLeft) * k;
    curTop += (targetTop - curTop) * k;
    const done = Math.abs(targetLeft - curLeft) < 0.3 && Math.abs(targetTop - curTop) < 0.3;
    if (done) {
      curLeft = targetLeft;
      curTop = targetTop;
    }
    panel.style.left = `${curLeft}px`;
    panel.style.top = `${curTop}px`;
    if (done) {
      glideFrame = null;
      endGlide();
      if (!drag) saveNow();
      return;
    }
    glideFrame = requestAnimationFrame(tick);
  };

  const startGlide = () => {
    if (glideFrame !== null) return;
    lastTime = null;
    glideFrame = requestAnimationFrame(tick);
  };

  header.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    if (event.target && event.target.closest && event.target.closest('button')) return;
    event.preventDefault();
    const rect = panel.getBoundingClientRect();
    if (glideFrame !== null) {
      cancelAnimationFrame(glideFrame);
      glideFrame = null;
    }
    savedTransition = panel.style.transition;
    panel.style.transition = 'none';
    drag = {
      startX: event.clientX,
      startY: event.clientY,
      startLeft: rect.left,
      startTop: rect.top
    };
    curLeft = rect.left;
    curTop = rect.top;
    targetLeft = rect.left;
    targetTop = rect.top;
    panel.classList.add('cc-dragging');
    panel.style.left = `${rect.left}px`;
    panel.style.top = `${rect.top}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    header.setPointerCapture?.(event.pointerId);
  });

  header.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const pos = clamp(
      drag.startLeft + event.clientX - drag.startX,
      drag.startTop + event.clientY - drag.startY
    );
    targetLeft = pos.left;
    targetTop = pos.top;
    startGlide();
  });

  const stopDrag = (event) => {
    if (!drag) return;
    drag = null;
    panel.classList.remove('cc-dragging');
    try {
      header.releasePointerCapture?.(event.pointerId);
    } catch {}
    if (glideFrame === null) {
      endGlide();
      saveNow();
    }
  };

  header.addEventListener('pointerup', stopDrag);
  header.addEventListener('pointercancel', stopDrag);
}

// Initialize the extension
function initialize() {
  // Inject styles
  injectStyles();

  // Create panel container
  const existingPanel = document.getElementById('cc-panel');
  if (existingPanel) {
    existingPanel.remove();
  }

  const panel = document.createElement('div');
  panel.id = 'cc-panel';
  panel.className = 'cc-panel';
  panel.innerHTML = createPanelHTML();

  // Find insertion point
  const mainBody = document.querySelector(".board-layout-main");
  if (mainBody) {
    mainBody.prepend(panel);
  } else {
    document.body.appendChild(panel);
  }
  setupPanelDrag(panel);

  // Minimize / expand
  const minBtn = document.getElementById('cc-min-btn');
  if (minBtn) {
    minBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      setMinimized(panel, !panel.classList.contains('cc-minimized'));
    });
  }
  const header = panel.querySelector('.cc-header');
  if (header) {
    header.addEventListener('dblclick', (event) => {
      if (event.target && event.target.closest && event.target.closest('button')) return;
      setMinimized(panel, !panel.classList.contains('cc-minimized'));
    });
  }

  // Setup event listeners
  const toggleBtn = document.getElementById('cc-toggle-btn');
  const depthSlider = document.getElementById('cc-depth-slider');
  const depthDisplay = document.getElementById('cc-depth-display');
  const sliderFill = document.getElementById('cc-slider-fill');

  toggleBtn.addEventListener('click', () => {
    if (hackRunning) {
      stopAnalysis();
      updateUIState(false);
      return;
    }

    toggleBtn.disabled = true;
    toggleBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="spin">
        <circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="32">
          <animate attributeName="stroke-dashoffset" dur="1s" values="32;0" repeatCount="indefinite"/>
        </circle>
      </svg>
      <span>Starting...</span>
    `;

    setTimeout(async () => {
      const result = await startAnalysis();
      if (result.status) {
        hackRunning = true;
        updateUIState(true);
        // Analyze the position that is on the board right now
        requestEngineAnalysis();
      } else {
        updateUIState(false);
        if (result.error) showPanelError(result.error);
      }
      toggleBtn.disabled = false;
    }, 500);
  });

  depthSlider.addEventListener('input', (e) => {
    globalDepth = parseInt(e.target.value, 10);
    depthDisplay.textContent = globalDepth;
    depthDisplay.classList.remove('cc-bump');
    void depthDisplay.offsetWidth;
    depthDisplay.classList.add('cc-bump');
    sliderFill.style.width = `${(globalDepth / 40) * 100}%`;
    saveSettings({ depth: globalDepth });
  });

  // A new depth applies to the running analysis at once
  depthSlider.addEventListener('change', () => {
    if (hackRunning && engineReady) requestEngineAnalysis();
  });

  // Elo slider: the value limits Stockfish strength. Reset turns the limit off.
  const eloSlider = document.getElementById('cc-elo-slider');
  const eloReset = document.getElementById('cc-elo-reset');
  eloSlider.addEventListener('input', (e) => {
    eloLimit = clampElo(parseInt(e.target.value, 10));
    applyEloToUI();
    const eloDisplay = document.getElementById('cc-elo-display');
    if (eloDisplay) {
      eloDisplay.classList.remove('cc-bump');
      void eloDisplay.offsetWidth;
      eloDisplay.classList.add('cc-bump');
    }
    saveSettings({ eloLimit });
  });
  eloSlider.addEventListener('change', applyEloChange);
  eloReset.addEventListener('click', () => {
    eloLimit = null;
    applyEloToUI();
    saveSettings({ eloLimit: null });
    applyEloChange();
  });

  // Keep the panel inside the window when the window changes size
  window.addEventListener('resize', () => {
    if (!panel.style.left) return;
    const rect = panel.getBoundingClientRect();
    const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
    const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
    const nextLeft = Math.min(Math.max(0, rect.left), maxLeft);
    const nextTop = Math.min(Math.max(0, rect.top), maxTop);
    if (nextLeft !== rect.left || nextTop !== rect.top) {
      panel.style.left = `${nextLeft}px`;
      panel.style.top = `${nextTop}px`;
    }
  });

  // Load saved depth and panel position
  loadSettings((saved) => {
    if (!saved) return;
    if (typeof saved.depth === 'number' && saved.depth >= 1 && saved.depth <= 40) {
      globalDepth = Math.round(saved.depth);
      applyDepthToUI();
    }
    if (Object.prototype.hasOwnProperty.call(saved, 'eloLimit')) {
      eloLimit = clampElo(saved.eloLimit);
      applyEloToUI();
    }
    if (typeof saved.panelLeft === 'number' && typeof saved.panelTop === 'number') {
      const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
      const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
      panel.style.left = `${Math.min(Math.max(0, saved.panelLeft), maxLeft)}px`;
      panel.style.top = `${Math.min(Math.max(0, saved.panelTop), maxTop)}px`;
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
    }
    if (saved.minimized === true) {
      setMinimized(panel, true, false);
    }
  });

  // Add spin animation style
  const spinStyle = document.createElement('style');
  spinStyle.textContent = `
    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .spin { animation: spin 1s linear infinite; }
  `;
  document.head.appendChild(spinStyle);
}

// Wait for page to be ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}
