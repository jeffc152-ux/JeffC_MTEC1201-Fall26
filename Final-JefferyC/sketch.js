/*
  Name: Jeffery Chong
  Title: SYNAPSE // QUARANTINE (Final Project)
  Goal: Neutralize incoming bio-corruption nodes before they breach the central
        biosphere core and push stability to 0%. Reach 600 points to stabilize.

  User Instructions:
  - MENU: Press [ENTER] to initialize the defense grid.
  - RUNNING:
      * Move MOUSE to steer crosshairs (locks onto nearby nodes).
      * LEFT-CLICK a corruption node to neutralize it (+25 pts, +3% stability).
      * Press [SPACEBAR] when ready to trigger a SYSTEM PURGE shockwave
        (clears/neutralizes active nodes for +15 pts each at a stability &
        cooldown cost).
      * Press [M] to toggle procedural synth sound effects.
  - OVERLOAD / VICTORY: Press [R] to reboot the system cache and return to the menu.
*/

let gameState = "MENU"; // "MENU", "RUNNING", "OVERLOAD", "VICTORY"
let corePulseSize = 40;
let stabilityLevel = 100;
let score = 0;
let targetScore = 600;
let purgeCooldown = 0;
const PURGE_COOLDOWN_MAX = 240; // 4 seconds at 60fps
let screenShakeTimer = 0;
let hitFlashTimer = 0;
let soundEnabled = true;
let audioCtx = null;

let telemetryParticles = [];
let corruptionNodes = [];
let shockwaves = [];

function unlockAudio() {
  if (!soundEnabled) return;
  if (!audioCtx) {
    let AudioContextClass = window.AudioContext || window.AudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx || audioCtx.state === "suspended") {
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

class CorruptionNode {
  constructor(targetX, targetY, difficulty) {
    let angle = random(TWO_PI);
    let spawnDist = max(width, height) * 0.56;
    this.x = targetX + cos(angle) * spawnDist;
    this.y = targetY + sin(angle) * spawnDist;

    let roll = random();
    if (roll < 0.22 || difficulty > 1.15) {
      // Armored node: 2 HP, higher reward
      this.kind = "ARMORED";
      this.hp = 2;
      this.radius = 18;
      this.speed = random(1.4, 2.0) * difficulty;
      this.points = 45;
      this.breachDamage = 25;
    } else if (roll < 0.52) {
      // Fast spore: smaller, quicker
      this.kind = "SPORE";
      this.hp = 1;
      this.radius = 12;
      this.speed = random(2.5, 3.5) * difficulty;
      this.points = 30;
      this.breachDamage = 15;
    } else {
      // Standard glitch node
      this.kind = "GLITCH";
      this.hp = 1;
      this.radius = 15;
      this.speed = random(1.8, 2.6) * difficulty;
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

function setup() {
  createCanvas(900, 600);
  textFont("Courier Prime");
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

  // Subtle damage/purge flash overlay
  if (hitFlashTimer > 0) {
    noStroke();
    fill(255, 40, 110, map(hitFlashTimer, 0, 12, 0, 55));
    rect(0, 0, width, height);
    hitFlashTimer--;
  }
  pop();
}

// Resets all game variables and entities back to initial standby state
function resetSystem() {
  gameState = "MENU";
  corePulseSize = 40;
  stabilityLevel = 100;
  score = 0;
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

function drawMenuState() {
  background(8, 14, 24);
  drawGridOverlay();
  updateAndDrawParticles(0.4);
  drawCore(0.06, 0.45);

  // Center translucent panel for readability
  noStroke();
  fill(8, 14, 24, 195);
  rectMode(CENTER);
  rect(width / 2, height / 2, 660, 360, 12);
  rectMode(CORNER);

  stroke(0, 255, 180, 110);
  strokeWeight(1.5);
  noFill();
  rectMode(CENTER);
  rect(width / 2, height / 2, 660, 360, 12);
  rectMode(CORNER);

  noStroke();
  fill(0, 255, 180);
  textSize(30);
  textAlign(CENTER, CENTER);
  text("SYNAPSE // QUARANTINE", width / 2, height / 2 - 115);

  fill(90, 190, 255);
  textSize(13);
  text("CYBERNETIC BIOSPHERE CORE DEFENSE", width / 2, height / 2 - 82);

  fill(210, 230, 245);
  textSize(13);
  text(
    "Click corrupted nodes before they breach the core. Reach " + targetScore + " PTS to stabilize.",
    width / 2,
    height / 2 - 38
  );

  fill(140, 175, 205);
  textSize(12);
  text("MOUSE: Aim & Click Nodes   |   [SPACE]: System Purge (Costs Stability & Cooldown)", width / 2, height / 2 - 5);
  text("Armored nodes (double ring) require 2 clicks; fast spores dart inward quickly.", width / 2, height / 2 + 18);

  let pulseAlpha = sin(frameCount * 0.1) * 100 + 155;
  fill(0, 255, 180, pulseAlpha);
  textSize(16);
  text(">> PRESS [ENTER] TO INITIALIZE DEFENSE <<", width / 2, height / 2 + 85);

  fill(110, 140, 165);
  textSize(11);
  text("AUDIO: " + (soundEnabled ? "ENABLED ([M] to mute)" : "MUTED ([M] to unmute)"), width / 2, height / 2 + 130);

  textAlign(LEFT, BASELINE);
}

function drawRunningState() {
  background(8, 14, 24, 85);
  drawGridOverlay();

  if (purgeCooldown > 0) {
    purgeCooldown--;
  }

  updateAndDrawParticles(1.0);
  updateAndDrawShockwaves();

  // Difficulty ramps slightly with score
  let difficulty = map(score, 0, targetScore, 1.0, 1.50);
  let spawnInterval = max(25, floor(65 / difficulty));
  let maxNodes = 15;

  if (frameCount % spawnInterval === 0 && corruptionNodes.length < maxNodes) {
    corruptionNodes.push(new CorruptionNode(width / 2, height / 2, difficulty));
  }

  // Update nodes from back to front for safe removal
  for (let i = corruptionNodes.length - 1; i >= 0; i--) {
    let node = corruptionNodes[i];
    node.update(width / 2, height / 2);
    node.display();

    let distToCore = dist(node.x, node.y, width / 2, height / 2);
    if (distToCore < corePulseSize * 0.45 + node.radius * 0.4) {
      corruptionNodes.splice(i, 1);
      stabilityLevel = max(0, stabilityLevel - node.breachDamage);
      screenShakeTimer = 16;
      hitFlashTimer = 10;
      shockwaves.push(new PulseShockwave(width / 2, height / 2, color(255, 50, 90), 90));
      playTone(130, "sawtooth", 0.18);
    }
  }

  drawCore(0.12 * difficulty, map(stabilityLevel, 0, 100, 1.0, 0.2));
  drawCrosshairs();
  drawHUD();

  if (stabilityLevel <= 0) {
    stabilityLevel = 0;
    gameState = "OVERLOAD";
    playTone(95, "sawtooth", 0.45);
  } else if (score >= targetScore) {
    gameState = "VICTORY";
    playTone(587.33, "triangle", 0.35);
  }
}

function drawOverloadState() {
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
  text("CRITICAL SYSTEM OVERLOAD", width / 2, height / 2 - 65);

  fill(245, 195, 205);
  textSize(14);
  text("Corruption breached the biosphere core. Final Score: " + score + " / " + targetScore, width / 2, height / 2 - 15);

  fill(255, 255, 255, sin(frameCount * 0.14) * 115 + 140);
  textSize(15);
  text(">> PRESS [R] TO REBOOT SYSTEM CACHE <<", width / 2, height / 2 + 45);

  textAlign(LEFT, BASELINE);
}

function drawVictoryState() {
  background(6, 26, 22);
  drawGridOverlay();
  updateAndDrawParticles(0.7);
  drawCore(0.08, 0.15);

  noStroke();
  fill(0, 255, 180);
  textSize(30);
  textAlign(CENTER, CENTER);
  text("BIOSPHERE STABILIZED", width / 2, height / 2 - 65);

  fill(190, 250, 230);
  textSize(14);
  text("Sector threats contained. Final Score: " + score + " | Remaining Stability: " + ceil(stabilityLevel) + "%", width / 2, height / 2 - 15);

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

  // Motion trail line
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
  noStroke();
  fill(10, 18, 30, 190);
  rect(14, 12, 230, 82, 8);
  rect(width - 254, 12, 240, 44, 8);

  // Top-left telemetry
  fill(0, 255, 180);
  textSize(12);
  text("SCORE: " + score + " / " + targetScore, 26, 32);

  let stabCol = stabilityLevel > 40 ? color(90, 210, 255) : color(255, 70, 95);
  fill(stabCol);
  text("STABILITY: " + ceil(stabilityLevel) + "%", 26, 52);

  // Stability bar
  fill(30, 45, 65);
  rect(26, 62, 195, 10, 4);
  fill(stabCol);
  rect(26, 62, 195 * (stabilityLevel / 100), 10, 4);

  // Top-right purge status
  if (purgeCooldown === 0) {
    fill(0, 255, 180);
    text("PURGE READY [SPACE]", width - 240, 38);
  } else {
    fill(145, 165, 190);
    text("PURGE RECHARGE: " + (purgeCooldown / 60).toFixed(1) + "s", width - 240, 38);
  }

  // Bottom bar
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

  purgeCooldown = PURGE_COOLDOWN_MAX;
  stabilityLevel = max(0, stabilityLevel - 18);
  screenShakeTimer = 14;
  hitFlashTimer = 8;

  let clearedCount = corruptionNodes.length;
  score += clearedCount * 15;
  corruptionNodes = [];

  shockwaves.push(new PulseShockwave(width / 2, height / 2, color(0, 255, 180), 460));
  playTone(220, "triangle", 0.25);
}

function mousePressed() {
  unlockAudio();
  if (gameState !== "RUNNING") return;

  for (let i = corruptionNodes.length - 1; i >= 0; i--) {
    let node = corruptionNodes[i];
    if (dist(mouseX, mouseY, node.x, node.y) <= node.radius + 8) {
      let destroyed = node.takeHit();
      shockwaves.push(new PulseShockwave(node.x, node.y, color(255, 0, 140), 42));

      if (destroyed) {
        corruptionNodes.splice(i, 1);
        score += node.points;
        stabilityLevel = min(100, stabilityLevel + 3);
        playTone(520, "sine", 0.09);
      } else {
        score += 5;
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
    return;
  }

  if (gameState === "MENU" || keyCode === ENTER) {
    gameState = "RUNNING";
    playTone(440, "triangle", 0.14);
  } else if (gameState === "RUNNING" || key === " ") {
    triggerSystemPurge();
  } else if ((gameState === "OVERLOAD" || gameState === "VICTORY") || (key === "r" || key === "R")) {
    resetSystem();
  }
}