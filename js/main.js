// Entry point: wire DOM elements to GameEngine

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('gameCanvas');

  const ui = {
    hud: document.getElementById('hud'),
    scoreValue: document.getElementById('scoreValue'),
    comboValue: document.getElementById('comboValue'),
    waveValue: document.getElementById('waveValue'),
    polarityBadge: document.getElementById('polarityBadge'),
    polarityText: document.getElementById('polarityText'),
    chargeFill: document.getElementById('chargeFill'),
    chargeLabel: document.getElementById('chargeLabel'),
    shieldPips: document.getElementById('shieldPips'),
    muteBtn: document.getElementById('muteBtn'),
    pauseBtn: document.getElementById('pauseBtn'),
    startScreen: document.getElementById('startScreen'),
    pauseScreen: document.getElementById('pauseScreen'),
    gameOverScreen: document.getElementById('gameOverScreen'),
    startBest: document.getElementById('startBest'),
    finalScore: document.getElementById('finalScore'),
    finalBest: document.getElementById('finalBest'),
    finalWave: document.getElementById('finalWave'),
    mobileControls: document.getElementById('mobileControls'),
    mobilePulseBtn: document.getElementById('mobilePulseBtn'),
  };

  const game = new GameEngine(canvas, ui);

  document.getElementById('startBtn').addEventListener('click', () => game.startGame());
  document.getElementById('resumeBtn').addEventListener('click', () => game.togglePause());
  document.getElementById('restartFromPauseBtn').addEventListener('click', () => game.startGame());
  document.getElementById('retryBtn').addEventListener('click', () => game.startGame());
  ui.pauseBtn.addEventListener('click', () => game.togglePause());
  ui.muteBtn.addEventListener('click', () => game.toggleMute());

  const mobileFlipBtn = document.getElementById('mobileFlipBtn');
  if (mobileFlipBtn) {
    mobileFlipBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (game.state === 'playing') game.flipPolarity();
    });
  }
  if (ui.mobilePulseBtn) {
    ui.mobilePulseBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (game.state === 'playing') game.triggerPulse();
    });
  }
});
