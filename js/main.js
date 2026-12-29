// Entry point: wire DOM elements to GameEngine

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('gameCanvas');

  const ui = {
    hud: document.getElementById('hud'),
    scoreValue: document.getElementById('scoreValue'),
    comboValue: document.getElementById('comboValue'),
    waveValue: document.getElementById('waveValue'),
    timerValue: document.getElementById('timerValue'),
    hudTideValue: document.getElementById('hudTideValue'),
    hudPinValue: document.getElementById('hudPinValue'),
    objectivesPanel: document.getElementById('objectivesPanel'),
    objSequence: document.getElementById('objSequence'),
    objNodeA: document.getElementById('objNodeA'),
    objNodeB: document.getElementById('objNodeB'),
    polarityBadge: document.getElementById('polarityBadge'),
    polarityText: document.getElementById('polarityText'),
    chargeFill: document.getElementById('chargeFill'),
    chargeLabel: document.getElementById('chargeLabel'),
    shieldPips: document.getElementById('shieldPips'),
    muteBtn: document.getElementById('muteBtn'),
    pauseBtn: document.getElementById('pauseBtn'),
    startScreen: document.getElementById('startScreen'),
    pauseScreen: document.getElementById('pauseScreen'),
    levelVictoryScreen: document.getElementById('levelVictoryScreen'),
    victoryEyebrow: document.getElementById('victoryEyebrow'),
    victorySubtitle: document.getElementById('victorySubtitle'),
    victoryStatus: document.getElementById('victoryStatus'),
    victoryTime: document.getElementById('victoryTime'),
    victoryLives: document.getElementById('victoryLives'),
    levelLockStatus: document.getElementById('levelLockStatus'),
    gameOverScreen: document.getElementById('gameOverScreen'),
    gameOverEyebrow: document.getElementById('gameOverEyebrow'),
    startBest: document.getElementById('startBest'),
    finalScore: document.getElementById('finalScore'),
    finalBest: document.getElementById('finalBest'),
    finalWave: document.getElementById('finalWave'),
    mobileControls: document.getElementById('mobileControls'),
    mobilePulseBtn: document.getElementById('mobilePulseBtn'),
  };

  const game = new GameEngine(canvas, ui);

  // Subtle click sound for all buttons (respects mute toggle)
  document.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      game.sound.ensureContext();
      game.sound.buttonClick();
    });
  });

  document.getElementById('startBtn').addEventListener('click', () => game.startGame());
  document.getElementById('resumeBtn').addEventListener('click', () => game.togglePause());
  const continueLevelBtn = document.getElementById('continueLevelBtn');
  if (continueLevelBtn) {
    continueLevelBtn.addEventListener('click', () => game.continueNextLevel());
  }
  const victoryMenuBtn = document.getElementById('victoryMenuBtn');
  if (victoryMenuBtn) {
    victoryMenuBtn.addEventListener('click', () => game.returnToMenu());
  }
  document.getElementById('restartFromPauseBtn').addEventListener('click', () => game.startGame());
  document.getElementById('retryBtn').addEventListener('click', () => game.startGame());
  const gameOverMenuBtn = document.getElementById('gameOverMenuBtn');
  if (gameOverMenuBtn) {
    gameOverMenuBtn.addEventListener('click', () => game.returnToMenu());
  }
  ui.pauseBtn.addEventListener('click', () => game.togglePause());

  const titleSoundBtn = document.getElementById('titleSoundBtn');
  const syncSoundButtons = () => {
    const label = game.sound.muted ? 'Sound: Off' : 'Sound: On';
    if (titleSoundBtn) titleSoundBtn.textContent = label;
    ui.muteBtn.textContent = game.sound.muted ? '🔇' : '🔊';
  };
  ui.muteBtn.addEventListener('click', () => {
    game.toggleMute();
    syncSoundButtons();
  });
  if (titleSoundBtn) {
    titleSoundBtn.addEventListener('click', () => {
      game.toggleMute();
      syncSoundButtons();
    });
  }

  const instructionsScreen = document.getElementById('instructionsScreen');
  const instructionsBtn = document.getElementById('instructionsBtn');
  const closeInstructionsBtn = document.getElementById('closeInstructionsBtn');
  if (instructionsBtn && instructionsScreen) {
    instructionsBtn.addEventListener('click', () => {
      instructionsScreen.classList.remove('hidden');
    });
  }
  if (closeInstructionsBtn && instructionsScreen) {
    closeInstructionsBtn.addEventListener('click', () => {
      instructionsScreen.classList.add('hidden');
    });
  }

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
