/*
  Name: Jeffery Chong
  Title: SYNAPSE // QUARANTINE (Expanded p5.js Game - Waves & Difficulty)
  Goal: Neutralize incoming bio-corruption nodes across survival waves before
        they breach the central biosphere core and push stability to 0%.

  User Instructions:
  - MENU:
      * Press [D] to cycle difficulty (CASUAL / STANDARD / NIGHTMARE).
      * Press [ENTER] (or click canvas then press [ENTER]) to initialize.
  - RUNNING:
      * Move MOUSE to steer crosshairs (locks onto nearby nodes).
      * LEFT-CLICK a corruption node to neutralize it.
      * Press [SPACEBAR] when ready to trigger a SYSTEM PURGE shockwave
        (clears active nodes for partial points at a stability & cooldown cost).
      * Press [M] to toggle procedural synth sound effects.
  - OVERLOAD / VICTORY: Press [R] to reboot the system cache and return to the menu.
*/

let gameState = "MENU"; // "MENU", "RUNNING", "OVERLOAD", "VICTORY"
let corePulseSize = 40;
let stabilityLevel = 100;
let score = 0;
let wave = 1;
let maxWaves = 5;
let waveStartScore = 0;
let waveQuota = 150;
let waveBannerTimer = 0;
let waveBannerText = "";
let canvasRef = null;

// Difficulty configuration
const DIFFICULTIES = [
  {
    name: "CASUAL",
    speedMult: 0.8,
    spawnMult: 1.25,
    damageMult: 0.75,
    scoreMult: 0.85,
    baseQuota: 130,
    quotaStep: 45,
    accent: [90, 220, 255]
  },
  {
    name: "STANDARD",
    speedMult: 1.0,
    spawnMult: 1.0,
    damageMult: 1.0,
    scoreMult: 1.0,
    baseQuota: 150,
    quotaStep: 60,
    accent: [0, 255, 180]
  },
  {
    name: "NIGHTMARE",
    speedMult: 1.32,
    spawnMult: 0.74,
    damageMult: 1.35,
    scoreMult: 1.35,
    baseQuota: 180,
    quotaStep: 75,
    accent: [255, 70, 110]
  }
];
let difficultyIndex = 1; // Default: STANDARD

let purgeCooldown = 0;
const PURGE_COOLDOWN_MAX = 240; // 4 seconds at 60fps
let screenShakeTimer = 0;
let hitFlashTimer = 0;
let soundEnabled = true;
let audioCtx = null;

let telemetryParticles = [];
let corruptionNodes = [];
let shockwaves = [];

function getDifficulty() {
  return DIFFICULTIES[difficultyIndex];
}

function getWaveQuota(w) {
  let d = getDifficulty();
  return d.baseQuota + (w - 1) * d.quotaStep;
}

function focusCanvas() {
  if (canvasRef && canvasRef.elt && typeof canvasRef.elt.focus === "function") {
    canvasRef.elt.setAttribute("tabindex", "0");
    canvasRef.elt.focus();
  }
}

function setup() {
  canvasRef = createCanvas(900, 600);
  focusCanvas();
  textFont("Courier Prime, monospace");
  resetSystem();
}

function draw() {
  push();
  if (screenShakeTimer > 0) {
    let mag = map(screenShakeTimer, 0, 20, 1, 6);
    translate(random(-mag, mag), random(-mag, mag));
    screenShakeTimer--;
  }

  if (gameState === "MENU") {
    drawMenuState();
  } else if (gameState === "RUNNING") {
    drawRunningState();
  } else if (gameState === "OVERLOAD") {
    drawOverloadState();
  } else if (gameState === "VICTORY") {
    drawVictoryState();
  }

  if (hitFlashTimer > 0) {
    noStroke();
    fill(255, 40, 110, map(hitFlashTimer, 0, 12, 0, 55));
    rect(0, 0, width, height);
    hitFlashTimer--;
  }
  pop();
}

// Resets all game variables, wave counters, and entities back to initial standby state
function resetSystem() {
  gameState = "MENU";
  corePulseSize = 40;
  stabilityLevel = 100;
  score = 0;
  wave = 1;
  waveStartScore = 0;
  waveQuota = getWaveQuota(1);
  waveBannerTimer = 0;
  waveBannerText = "";

  purgeCooldown = 0;
  screenShakeTimer = 0;
  hitFlashTimer = 0;
  corruptionNodes = [];
  shockwaves = [];
  telemetryParticles = [];

  for (let i = 0; i < 55; i++) {
    telemetryParticles.push(new TelemetryParticle(random(width), random(height)));
  }
}

function startNewRun() {
  stabilityLevel = 100;
  score = 0;
  wave = 1;
  waveStartScore = 0;
  waveQuota = getWaveQuota(1);
  corruptionNodes = [];
  shockwaves = [];
  purgeCooldown = 0;
  gameState = "RUNNING";
  showWaveBanner("WAVE 1 // INITIALIZING", 110);
  playTone(440, "triangle", 0.14);
}

function showWaveBanner(msg, durationFrames) {
  waveBannerText = msg;
  waveBannerTimer = durationFrames;
}

function drawMenuState() {
  let d = getDifficulty();
  background(8, 14, 24);
  drawGridOverlay();
  updateAndDrawParticles(0.4);
  drawCore(0.06, 0.45);

  noStroke();
  fill(8, 14, 24, 200);
  rectMode(CENTER);
  rect(width / 2, height / 2, 680, 395, 12);
  rectMode(CORNER);

  stroke(0, 255, 180, 110);
  strokeWeight(1.5);
  noFill();
  rectMode(CENTER);
  rect(width / 2, height / 2, 680, 395, 12);
  rectMode(CORNER);

  noStroke();
  fill(0, 255, 180);
  textSize(30);
  textAlign(CENTER, CENTER);
  text("SYNAPSE // QUARANTINE", width / 2, height / 2 - 135);

  fill(90, 190, 255);
  textSize(13);
  text("SURVIVE " + maxWaves + " CORRUPTION WAVES TO STABILIZE THE CORE", width / 2, height / 2 - 102);

  fill(d.accent[0], d.accent[1], d.accent[2]);
  textSize(15);
  text("DIFFICULTY: [" + d.name + "]  (Press [D] to switch)", width / 2, height / 2 - 62);

  fill(165, 195, 220);
  textSize(11);
  text(
    "Speed x" + d.speedMult.toFixed(2) +
    "  |  Spawn Rate x" + (1 / d.spawnMult).toFixed(2) +
    "  |  Damage x" + d.damageMult.toFixed(2) +
    "  |  Score x" + d.scoreMult.toFixed(2),
    width / 2,
    height / 2 - 38
  );

  fill(210, 230, 245);
  textSize(12);
  text("CLICK nodes to neutralize   |   [SPACE]: System Purge shockwave", width / 2, height / 2 + 2);
  text("Clear each wave's point quota to advance and earn a stability bonus.", width / 2, height / 2 + 24);

  let pulseAlpha = sin(frameCount * 0.1) * 100 + 155;
  fill(0, 255, 180, pulseAlpha);
  textSize(16);
  text(">> PRESS [ENTER] TO BEGIN WAVE 1 <<", width / 2, height / 2 + 88);

  fill(110, 140, 165);
  textSize(11);
  text("AUDIO: " + (soundEnabled ? "ENABLED ([M] to mute)" : "MUTED ([M] to unmute)"), width / 2, height / 2 + 135);

  textAlign(LEFT, BASELINE);
}

function drawRunningState() {
  let d = getDifficulty();
  background(8, 14, 24, 85);
  drawGridOverlay();

  if (purgeCooldown > 0) {
    purgeCooldown--;
  }
  if (waveBannerTimer > 0) {
    waveBannerTimer--;
  }

  updateAndDrawParticles(1.0 + (wave - 1) * 0.12);
  updateAndDrawShockwaves();

  let waveFactor = 1 + (wave - 1) * 0.14;
  let effectiveSpeed = d.speedMult * waveFactor;
  let spawnInterval = max(18, floor((60 * d.spawnMult) / (1 + (wave - 1) * 0.12)));
  let maxNodes = min(22, 12 + wave * 2);

  if (frameCount % spawnInterval === 0 && corruptionNodes.length < maxNodes) {
    corruptionNodes.push(new CorruptionNode(width / 2, height / 2, effectiveSpeed, wave));
  }

  for (let i = corruptionNodes.length - 1; i >= 0; i--) {
    let node = corruptionNodes[i];
    node.update(width / 2, height / 2);
    node.display();

    let distToCore = dist(node.x, node.y, width / 2, height / 2);
    if (distToCore < corePulseSize * 0.45 + node.radius * 0.4) {
      corruptionNodes.splice(i, 1);
      let dmg = node.breachDamage * d.damageMult;
      stabilityLevel = max(0, stabilityLevel - dmg);
      screenShakeTimer = 16;
      hitFlashTimer = 10;
      shockwaves.push(new PulseShockwave(width / 2, height / 2, color(255, 50, 90), 90));
      playTone(130, "sawtooth", 0.18);
    }
  }

  let waveEarned = score - waveStartScore;
  if (waveEarned >= waveQuota && stabilityLevel > 0) {
    score += 50;
    stabilityLevel = min(100, stabilityLevel + 10);
    shockwaves.push(new PulseShockwave(width / 2, height / 2, color(0, 255, 180), 420));
    playTone(587.33, "triangle", 0.25);

    if (wave >= maxWaves) {
      gameState = "VICTORY";
      return;
    } else {
      wave++;
      waveStartScore = score;
      waveQuota = getWaveQuota(wave);
      showWaveBanner("WAVE " + wave + " // THREAT ESCALATION (+10% STABILITY)", 130);
    }
  }

  drawCore(0.12 * effectiveSpeed, map(stabilityLevel, 0, 100, 1.0, 0.2));
  drawCrosshairs();
  drawHUD();
  drawWaveBanner();

  if (stabilityLevel <= 0) {
    stabilityLevel = 0;
    gameState = "OVERLOAD";
    playTone(95, "sawtooth", 0.45);
  }
}

function drawWaveBanner() {
  if (waveBannerTimer <= 0) return;

  let alpha = min(255, waveBannerTimer * 6);
  noStroke();
  fill(8, 16, 28, min(210, alpha));
  rectMode(CENTER);
  rect(width / 2, 115, 540, 38, 8);
  rectMode(CORNER);

  fill(0, 255, 180, alpha);
  textSize(13);
  textAlign(CENTER, CENTER);
  text(waveBannerText, width / 2, 115);
  textAlign(LEFT, BASELINE);
}

function drawOverloadState() {
  let d = getDifficulty();
  background(32, 6, 12);
  drawGridOverlay();
  updateAndDrawParticles(0.25);

  if (frameCount % 30 < 15) {
    stroke(255, 45, 75, 210);
    strokeWeight(5);
    noFill();
    rect(12, 12, width - 24, height - 24);
  }

  noStroke();
  fill(255, 70, 95);
  textSize(30);
  textAlign(CENTER, CENTER);
  text("CRITICAL SYSTEM OVERLOAD", width / 2, height / 2 - 70);

  fill(245, 195, 205);
  textSize(14);
  text("Reached Wave " + wave + " (" + d.name + ")  |  Final Score: " + score, width / 2, height / 2 - 20);

  fill(255, 255, 255, sin(frameCount * 0.14) * 115 + 140);
  textSize(15);
  text(">> PRESS [R] TO REBOOT SYSTEM CACHE <<", width / 2, height / 2 + 45);

  textAlign(LEFT, BASELINE);
}

function drawVictoryState() {
  let d = getDifficulty();
  background(6, 26, 22);
  drawGridOverlay();
  updateAndDrawParticles(0.7);
  drawCore(0.08, 0.15);

  noStroke();
  fill(0, 255, 180);
  textSize(30);
  textAlign(CENTER, CENTER);
  text("BIOSPHERE STABILIZED", width / 2, height / 2 - 70);

  fill(190, 250, 230);
  textSize(14);
  text(
    "Cleared All " + maxWaves + " Waves on " + d.name + "  |  Score: " + score + "  |  Stability: " + ceil(stabilityLevel) + "%",
    width / 2,
    height / 2 - 20
  );

  fill(255, 255, 255, sin(frameCount * 0.14) * 115 + 140);
  textSize(15);
  text(">> PRESS [R] TO REBOOT SYSTEM CACHE <<", width / 2, height / 2 + 45);

  textAlign(LEFT, BASELINE);
}

function drawGridOverlay() {
  stroke(0, 160, 255, 32);
  strokeWeight(1);
  for (let x = 0; x <= width; x += 75) {
    line(x, 0, x, height);
  }
  for (let y = 0; y <= height; y += 75) {
    line(0, y, width, y);
  }
}

function drawCore(pulseSpeed, dangerBlend) {
  let cx = width / 2;
  let cy = height / 2;
  corePulseSize += pulseSpeed * 10;
  if (corePulseSize > 110) {
    corePulseSize = 36;
  }

  let coreColor = lerpColor(color(0, 255, 180), color(255, 50, 90), dangerBlend);

  noFill();
  stroke(red(coreColor), green(coreColor), blue(coreColor), 150);
  strokeWeight(2);
  ellipse(cx, cy, corePulseSize, corePulseSize);

  stroke(red(coreColor), green(coreColor), blue(coreColor), 90);
  ellipse(cx, cy, corePulseSize * 0.55, corePulseSize * 0.55);

  noStroke();
  fill(red(coreColor), green(coreColor), blue(coreColor), 55);
  ellipse(cx, cy, 46, 46);
}

function drawCrosshairs() {
  let lockedNode = null;
  for (let node of corruptionNodes) {
    if (dist(mouseX, mouseY, node.x, node.y) <= node.radius + 8) {
      lockedNode = node;
      break;
    }
  }

  let tx = lockedNode ? lockedNode.x : mouseX;
  let ty = lockedNode ? lockedNode.y : mouseY;
  let reticleColor = lockedNode ? color(0, 255, 180) : color(80, 190, 255);
  let span = lockedNode ? lockedNode.radius + 10 : 18;

  stroke(255, 0, 128, 120);
  strokeWeight(1.5);
  line(mouseX, mouseY, pmouseX, pmouseY);

  stroke(red(reticleColor), green(reticleColor), blue(reticleColor), 220);
  strokeWeight(1.5);
  noFill();
  ellipse(tx, ty, span * 1.4, span * 1.4);
  line(tx - span, ty, tx + span, ty);
  line(tx, ty - span, tx, ty + span);
}

function drawHUD() {
  let d = getDifficulty();
  let waveEarned = min(waveQuota, max(0, score - waveStartScore));

  noStroke();
  fill(10, 18, 30, 195);
  rect(14, 12, 255, 102, 8);
  rect(width - 264, 12, 250, 62, 8);

  fill(0, 255, 180);
  textSize(12);
  text("WAVE " + wave + "/" + maxWaves + " [" + d.name + "]   SCORE: " + score, 26, 32);

  textSize(11);
  fill(175, 205, 230);
  text("WAVE QUOTA: " + waveEarned + " / " + waveQuota + " PTS", 26, 50);

  let stabCol = stabilityLevel > 40 ? color(90, 210, 255) : color(255, 70, 95);
  fill(stabCol);
  text("STABILITY: " + ceil(stabilityLevel) + "%", 26, 68);

  fill(30, 45, 65);
  rect(26, 78, 225, 10, 4);
  fill(stabCol);
  rect(26, 78, 225 * (stabilityLevel / 100), 10, 4);

  textSize(12);
  if (purgeCooldown === 0) {
    fill(0, 255, 180);
    text("PURGE READY [SPACE]", width - 248, 36);
  } else {
    fill(145, 165, 190);
    text("PURGE RECHARGE: " + (purgeCooldown / 60).toFixed(1) + "s", width - 248, 36);
  }

  fill(130, 160, 185);
  textSize(10);
  text("ACTIVE THREATS: " + corruptionNodes.length, width - 248, 56);

  fill(140, 175, 205);
  textSize(11);
  text("CLICK NODES TO NEUTRALIZE   |   [SPACE] PURGE (-18% STABILITY)   |   [M] SOUND", 20, height - 16);
}

function updateAndDrawParticles(speedMultiplier) {
  noStroke();
  for (let p of telemetryParticles) {
    p.update(speedMultiplier);
    p.display();
  }
}

function updateAndDrawShockwaves() {
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    shockwaves[i].update();
    shockwaves[i].display();
    if (shockwaves[i].finished()) {
      shockwaves.splice(i, 1);
    }
  }
}

function triggerSystemPurge() {
  if (purgeCooldown > 0 || gameState !== "RUNNING") return;

  let d = getDifficulty();
  purgeCooldown = PURGE_COOLDOWN_MAX;
  stabilityLevel = max(0, stabilityLevel - 18 * d.damageMult);
  screenShakeTimer = 14;
  hitFlashTimer = 8;

  let clearedCount = corruptionNodes.length;
  score += round(clearedCount * 15 * d.scoreMult);
  corruptionNodes = [];

  shockwaves.push(new PulseShockwave(width / 2, height / 2, color(0, 255, 180), 460));
  playTone(220, "triangle", 0.25);
}

function mousePressed() {
  focusCanvas();
  unlockAudio();
  if (gameState !== "RUNNING") return;

  let d = getDifficulty();
  for (let i = corruptionNodes.length - 1; i >= 0; i--) {
    let node = corruptionNodes[i];
    if (dist(mouseX, mouseY, node.x, node.y) <= node.radius + 8) {
      let destroyed = node.takeHit();
      shockwaves.push(new PulseShockwave(node.x, node.y, color(255, 0, 140), 42));

      if (destroyed) {
        corruptionNodes.splice(i, 1);
        score += round(node.points * d.scoreMult);
        stabilityLevel = min(100, stabilityLevel + 3);
        playTone(520, "sine", 0.09);
      } else {
        score += round(5 * d.scoreMult);
        playTone(310, "square", 0.06);
      }
      break;
    }
  }
}

function keyPressed() {
  unlockAudio();

  if (key === "m" || key === "M") {
    soundEnabled = !soundEnabled;
    return false;
  }

  if (gameState === "MENU") {
    if (key === "d" || key === "D") {
      difficultyIndex = (difficultyIndex + 1) % DIFFICULTIES.length;
      playTone(360 + difficultyIndex * 90, "sine", 0.08);
      return false;
    } else if (keyCode === ENTER || keyCode === RETURN || key === "Enter") {
      startNewRun();
      return false;
    }
  } else if (gameState === "RUNNING" && (key === " " || keyCode === 32)) {
    triggerSystemPurge();
    return false;
  } else if ((gameState === "OVERLOAD" || gameState === "VICTORY") && (key === "r" || key === "R")) {
    resetSystem();
    return false;
  }
}

function unlockAudio() {
  if (!soundEnabled) return;
  if (!audioCtx) {
    let AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function playTone(freq, type, duration) {
  if (!soundEnabled || !audioCtx) return;
  let now = audioCtx.currentTime;
  let osc = audioCtx.createOscillator();
  let gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

// --- CLASSES ---

class CorruptionNode {
  constructor(targetX, targetY, speedScale, currentWave) {
    let angle = random(TWO_PI);
    let spawnDist = max(width, height) * 0.56;
    this.x = targetX + cos(angle) * spawnDist;
    this.y = targetY + sin(angle) * spawnDist;

    let armoredChance = min(0.45, 0.12 + (currentWave - 1) * 0.08);
    let sporeChance = 0.32;
    let roll = random();

    if (roll < armoredChance && currentWave >= 2) {
      this.kind = "ARMORED";
      this.hp = currentWave >= 4 ? 3 : 2;
      this.radius = 18;
      this.speed = random(1.3, 1.9) * speedScale;
      this.points = 45;
      this.breachDamage = 24;
    } else if (roll < armoredChance + sporeChance) {
      this.kind = "SPORE";
      this.hp = 1;
      this.radius = 12;
      this.speed = random(2.4, 3.4) * speedScale;
      this.points = 30;
      this.breachDamage = 15;
    } else {
      this.kind = "GLITCH";
      this.hp = 1;
      this.radius = 15;
      this.speed = random(1.8, 2.5) * speedScale;
      this.points = 25;
      this.breachDamage = 20;
    }
  }

  update(targetX, targetY) {
    let angle = atan2(targetY - this.y, targetX - this.x);
    this.x += cos(angle) * this.speed;
    this.y += sin(angle) * this.speed;
  }

  takeHit() {
    this.hp--;
    return this.hp <= 0;
  }

  display() {
    let pulse = sin(frameCount * 0.22 + this.x * 0.02) * 3;
    noFill();
    stroke(255, 0, 128, 95);
    strokeWeight(2);
    ellipse(this.x, this.y, (this.radius + pulse) * 2, (this.radius + pulse) * 2);

    fill(this.kind === "SPORE" ? color(255, 95, 45) : color(255, 0, 128));
    stroke(255, 235, 245, 200);
    strokeWeight(1.5);
    ellipse(this.x, this.y, this.radius * 2, this.radius * 2);

    if (this.kind === "ARMORED" && this.hp > 1) {
      noFill();
      stroke(0, 255, 180, 210);
      strokeWeight(2);
      ellipse(this.x, this.y, (this.radius + 5) * 2, (this.radius + 5) * 2);
    }
  }
}

class PulseShockwave {
  constructor(x, y, col, maxRadius) {
    this.x = x;
    this.y = y;
    this.col = col;
    this.radius = 8;
    this.maxRadius = maxRadius;
    this.alpha = 210;
  }

  update() {
    this.radius += (this.maxRadius - this.radius) * 0.16 + 2;
    this.alpha -= 9;
  }

  display() {
    noFill();
    stroke(red(this.col), green(this.col), blue(this.col), max(0, this.alpha));
    strokeWeight(2.5);
    ellipse(this.x, this.y, this.radius * 2, this.radius * 2);
  }

  finished() {
    return this.alpha <= 0 || this.radius >= this.maxRadius;
  }
}

class TelemetryParticle {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.speed = random(0.5, 1.8);
    this.size = random(2, 4.5);
  }

  update(speedMultiplier) {
    this.y -= this.speed * speedMultiplier;
    if (this.y < 0) {
      this.y = height;
      this.x = random(width);
    }
  }

  display() {
    fill(0, 255, 180, 95);
    ellipse(this.x, this.y, this.size, this.size);
  }
}