/*
  Name: Jeffery Chong
  Title: Cybernetic Biosphere: Core Defense - Mk III (Final Project WIP #2)
  Goal: Neutralize incoming corruption nodes and armored anomalies before they
        breach the central biosphere core across escalating waves.

  User Instructions:
  - [MENU]: Press [ENTER] to initialize the defense system.
  - [RUNNING]: Move the mouse to aim crosshairs and [CLICK] nodes to neutralize
    them (Heavy nodes require 2 hits). Press [SPACEBAR] to trigger a System Purge
    that clears active nodes at a stability cost (with a 3-second cooldown).
  - [OVERLOAD / VICTORY]: Press [R] to reboot the system cache and return to
    the menu.
*/

let gameState = "MENU"; // "MENU", "RUNNING", "OVERLOAD", "VICTORY"
let corePulseSize = 32;
let signalVelocity = 1.4;
let stabilityLevel = 100;
let score = 0;
let targetScore = 600;
let waveNumber = 1;
let purgeCooldown = 0; // 180 frames = ~3s at 60fps
let screenShakeTimer = 0;
let flashAlpha = 0;

let telemetryParticles = [];
let corruptionNodes = [];
let burstParticles = [];
let shockwaves = [];

// Optional Web Audio API synthesizer (initialized on first user gesture)
let audioCtx = null;

function initAudio() {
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

function triggerSound(type) {
  if (!audioCtx) return;

  let now = audioCtx.currentTime;
  let osc = audioCtx.createOscillator();
  let gain = audioCtx.createGain();

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === "hit") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.start(now);
    osc.stop(now + 0.09);
  } else if (type === "armor") {
    osc.type = "square";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.start(now);
    osc.stop(now + 0.09);
  } else if (type === "breach") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.28);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  } else if (type === "purge") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.25);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.start(now);
    osc.stop(now + 0.26);
  } else if (type === "victory") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(554.37, now + 0.1);
    osc.frequency.setValueAtTime(659.25, now + 0.2);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.start(now);
    osc.stop(now + 0.45);
  }
}

class CorruptionNode {
  constructor(angle, spawnDist, wave) {
    this.x = width / 2 + cos(angle) * spawnDist;
    this.y = height / 2 + sin(angle) * spawnDist;

    let roll = random(1);
    if (wave >= 2 && roll > 0.78) {
      this.kind = "HEAVY";
      this.baseSize = 36;
      this.hp = 2;
      this.speed = random(1.1, 1.7) + wave * 0.12;
      this.points = 45;
    } else if (roll > 0.55) {
      this.kind = "DASHER";
      this.baseSize = 22;
      this.hp = 1;
      this.speed = random(2.3, 3.2) + wave * 0.15;
      this.points = 30;
    } else {
      this.kind = "STANDARD";
      this.baseSize = 26;
      this.hp = 1;
      this.speed = random(1.7, 2.5) + wave * 0.12;
      this.points = 20;
    }
  }

  update() {
    let angleToCenter = atan2(height / 2 - this.y, width / 2 - this.x);
    let currentSpeed = this.speed;

    // Dashers surge periodically as they close in
    if (this.kind === "DASHER") {
      let surge = sin(frameCount * 0.16 + this.x * 0.02);
      if (surge > 0.65) {
        currentSpeed *= 1.55;
      }
    }

    this.x += cos(angleToCenter) * currentSpeed;
    this.y += sin(angleToCenter) * currentSpeed;
  }

  display() {
    let pulseGlow = this.baseSize + sin(frameCount * 0.2) * 5;

    let primaryColor = color(255, 0, 128, 225);
    let glowColor = color(255, 0, 128, 85);

    if (this.kind === "HEAVY") {
      primaryColor = color(255, 130, 0, 230);
      glowColor = color(255, 130, 0, 85);
    } else if (this.kind === "DASHER") {
      primaryColor = color(180, 70, 255, 225);
      glowColor = color(180, 70, 255, 85);
    }

    // Outer glow
    noFill();
    stroke(glowColor);
    strokeWeight(3);
    ellipse(this.x, this.y, pulseGlow, pulseGlow);

    // Node body
    fill(primaryColor);
    stroke(255, 255, 255, 190);
    strokeWeight(1.5);
    ellipse(this.x, this.y, this.baseSize, this.baseSize);

    // Armored inner ring for heavy nodes
    if (this.kind === "HEAVY") {
      noFill();
      stroke(255, 240, 180, this.hp === 2 ? 220 : 90);
      strokeWeight(2);
      ellipse(this.x, this.y, this.baseSize * 0.55, this.baseSize * 0.55);
    }
  }

  hasReachedCore(coreRadius) {
    return dist(this.x, this.y, width / 2, height / 2) < coreRadius;
  }

  isHovered(mx, my) {
    return dist(mx, my, this.x, this.y) < this.baseSize * 0.75;
  }
}

class BurstParticle {
  constructor(x, y, col) {
    this.x = x;
    this.y = y;
    let angle = random(TWO_PI);
    let speed = random(1.5, 6.5);
    this.vx = cos(angle) * speed;
    this.vy = sin(angle) * speed;
    this.life = 255;
    this.size = random(3, 7);
    this.col = col;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.94;
    this.vy *= 0.94;
    this.life -= 9;
  }

  display() {
    noStroke();
    fill(red(this.col), green(this.col), blue(this.col), max(0, this.life));
    ellipse(this.x, this.y, this.size, this.size);
  }

  isDead() {
    return this.life <= 0;
  }
}

class Shockwave {
  constructor(x, y, maxRadius, col) {
    this.x = x;
    this.y = y;
    this.radius = 12;
    this.maxRadius = maxRadius;
    this.alpha = 210;
    this.col = col;
  }

  update() {
    this.radius += (this.maxRadius - this.radius) * 0.14;
    this.alpha -= 9;
  }

  display() {
    noFill();
    stroke(red(this.col), green(this.col), blue(this.col), max(0, this.alpha));
    strokeWeight(2.5);
    ellipse(this.x, this.y, this.radius * 2, this.radius * 2);
  }

  isDead() {
    return this.alpha <= 0;
  }
}

function spawnBurst(x, y, col, count = 14) {
  for (let i = 0; i < count; i++) {
    burstParticles.push(new BurstParticle(x, y, col));
  }
}

function setup() {
  createCanvas(900, 600);
  textFont("Courier Prime");
  initializeParticles();
}

function draw() {
  push();
  if (screenShakeTimer > 0) {
    let offsetX = random(-5, 5);
    let offsetY = random(-5, 5);
    translate(offsetX, offsetY);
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

  // Screen flash feedback for purges or core breaches
  if (flashAlpha > 0) {
    noStroke();
    fill(255, 255, 255, flashAlpha);
    rect(0, 0, width, height);
    flashAlpha -= 12;
  }

  drawSubtleScanlines();
  pop();
}

function initializeParticles() {
  telemetryParticles = [];
  for (let i = 0; i < 45; i++) {
    telemetryParticles.push({
      x: random(width),
      y: random(height),
      speed: random(0.5, 2.2),
      size: random(2, 5)
    });
  }
}

function drawGridOverlay() {
  stroke(0, 150, 255, 35);
  strokeWeight(1);
  for (let i = 0; i < width; i += width / 12) {
    line(i, 0, i, height);
  }
  for (let j = 0; j < height; j += height / 8) {
    line(0, j, width, j);
  }
}

function drawSubtleScanlines() {
  stroke(0, 0, 0, 22);
  strokeWeight(1);
  for (let y = 0; y < height; y += 4) {
    line(0, y, width, y);
  }
}

// Resets all game state, entities, and counters back to the initial menu
function resetSystem() {
  gameState = "MENU";
  corePulseSize = 32;
  signalVelocity = 1.4;
  stabilityLevel = 100;
  score = 0;
  waveNumber = 1;
  purgeCooldown = 0;
  screenShakeTimer = 0;
  flashAlpha = 0;
  corruptionNodes = [];
  burstParticles = [];
  shockwaves = [];
  initializeParticles();
}

function drawMenuState() {
  background(10, 15, 25);
  drawGridOverlay();

  for (let p of telemetryParticles) {
    p.y -= p.speed * 0.5;
    if (p.y < 0) p.y = height;
    noStroke();
    fill(0, 255, 180, 70);
    ellipse(p.x, p.y, p.size, p.size);
  }

  noStroke();
  fill(0, 255, 180);
  textSize(28);
  textAlign(CENTER, CENTER);
  text("CYBERNETIC BIOSPHERE", width / 2, height / 2 - 95);
  text("CORE DEFENSE - MK III", width / 2, height / 2 - 60);

  fill(0, 170, 255);
  textSize(14);
  text("Neutralize incoming corruption nodes before they breach the central core.", width / 2, height / 2 - 18);
  text("Reach 600 PTS to stabilize the sector  |  [SPACE] = Emergency Purge", width / 2, height / 2 + 12);

  fill(255, 255, 255, sin(frameCount * 0.1) * 127 + 128);
  textSize(15);
  text(">> PRESS [ENTER] TO INITIALIZE SYSTEM <<", width / 2, height / 2 + 65);

  textSize(12);
  fill(140, 175, 205);
  text("Threat Profiles: Pink = Standard | Purple = Surging Dasher | Orange = 2-Hit Heavy", width / 2, height / 2 + 125);

  textAlign(LEFT, BASELINE);
}

function drawRunningState() {
  background(10, 15, 25, 72);
  drawGridOverlay();

  // Update wave progression based on score
  waveNumber = 1 + floor(score / 150);

  if (purgeCooldown > 0) {
    purgeCooldown--;
  }

  // Telemetry background drift
  noStroke();
  for (let p of telemetryParticles) {
    p.y -= p.speed;
    if (p.y < 0) {
      p.y = height;
    }
    fill(0, 255, 180, 95);
    ellipse(p.x, p.y, p.size, p.size);
  }

  // Spawn nodes at a pace that scales gently with waveNumber
  let spawnInterval = max(28, 56 - (waveNumber - 1) * 6);
  let maxActiveNodes = min(18, 11 + waveNumber * 2);

  if (frameCount % spawnInterval === 0 && corruptionNodes.length < maxActiveNodes) {
    let spawnAngle = random(TWO_PI);
    let spawnDist = max(width, height) * 0.56;
    corruptionNodes.push(new CorruptionNode(spawnAngle, spawnDist, waveNumber));
  }

  // Update and render corruption nodes
  for (let i = corruptionNodes.length - 1; i >= 0; i--) {
    let node = corruptionNodes[i];
    node.update();
    node.display();

    if (node.hasReachedCore(corePulseSize * 0.52)) {
      spawnBurst(node.x, node.y, color(255, 50, 80), 16);
      shockwaves.push(new Shockwave(width / 2, height / 2, 110, color(255, 50, 80)));
      corruptionNodes.splice(i, 1);
      stabilityLevel -= 20;
      screenShakeTimer = 18;
      flashAlpha = 45;
      triggerSound("breach");
    }
  }

  // Update shockwaves
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    shockwaves[i].update();
    shockwaves[i].display();
    if (shockwaves[i].isDead()) {
      shockwaves.splice(i, 1);
    }
  }

  // Update burst particles
  for (let i = burstParticles.length - 1; i >= 0; i--) {
    burstParticles[i].update();
    burstParticles[i].display();
    if (burstParticles[i].isDead()) {
      burstParticles.splice(i, 1);
    }
  }

  // Central biosphere core rings
  corePulseSize += signalVelocity + (waveNumber - 1) * 0.15;
  if (corePulseSize > 125) {
    corePulseSize = 32;
  }

  noFill();
  stroke(0, 255, 180, 140);
  strokeWeight(2);
  ellipse(width / 2, height / 2, corePulseSize, corePulseSize);
  ellipse(width / 2, height / 2, corePulseSize * 0.52, corePulseSize * 0.52);

  // Target lock detection
  let hoveringNode = false;
  for (let node of corruptionNodes) {
    if (node.isHovered(mouseX, mouseY)) {
      hoveringNode = true;
      break;
    }
  }

  // Mouse trail and aiming reticle
  stroke(255, 0, 128, 140);
  strokeWeight(1.5);
  line(mouseX, mouseY, pmouseX, pmouseY);

  if (hoveringNode) {
    stroke(0, 255, 180, 235);
    noFill();
    ellipse(mouseX, mouseY, 34, 34);
  } else {
    stroke(0, 170, 255, 200);
  }
  line(mouseX - 20, mouseY, mouseX + 20, mouseY);
  line(mouseX, mouseY - 20, mouseX, mouseY + 20);

  // HUD & stability bar
  noStroke();
  fill(0, 170, 255);
  textSize(12);
  text("WAVE: " + waveNumber + "  |  SYSTEM: ACTIVE", 20, 28);
  text("SCORE: " + score + " / " + targetScore, 20, 48);
  text("STABILITY: " + max(0, int(stabilityLevel)) + "%", 20, 68);

  // Stability bar visual
  noFill();
  stroke(0, 170, 255, 140);
  strokeWeight(1);
  rect(20, 76, 150, 8);
  noStroke();
  fill(stabilityLevel > 35 ? color(0, 255, 180) : color(255, 60, 80));
  rect(21, 77, map(max(0, stabilityLevel), 0, 100, 0, 148), 6);

  fill(140, 180, 210);
  text("[CLICK] TARGET NODE", 20, height - 20);

  if (purgeCooldown === 0) {
    fill(0, 255, 180);
    text("[SPACE] PURGE READY", 720, height - 20);
  } else {
    fill(120, 140, 170);
    text("PURGE COOLDOWN: " + ceil(purgeCooldown / 60) + "s", 680, height - 20);
  }

  // Win/loss state transitions
  if (stabilityLevel <= 0) {
    gameState = "OVERLOAD";
  } else if (score >= targetScore) {
    triggerSound("victory");
    gameState = "VICTORY";
  }
}

function drawOverloadState() {
  background(40, 5, 10);
  drawGridOverlay();

  for (let p of burstParticles) {
    p.update();
    p.display();
  }

  if (frameCount % 30 < 15) {
    stroke(255, 0, 50, 200);
    strokeWeight(6);
    noFill();
    rect(10, 10, width - 20, height - 20);
  }

  noStroke();
  fill(255, 50, 50);
  textSize(26);
  textAlign(CENTER, CENTER);
  text("CRITICAL SYSTEM OVERLOAD", width / 2, height / 2 - 55);
  text("GAME OVER", width / 2, height / 2 - 15);

  fill(255, 200, 200);
  textSize(14);
  text("Corruption breached the core on Wave " + waveNumber + ". Final Score: " + score, width / 2, height / 2 + 80);

  fill(255, 255, 255, sin(frameCount * 0.15) * 127 + 128);
  text(">> PRESS [R] TO REBOOT SYSTEM CACHE <<", width / 2, height / 2 + 35);

  textAlign(LEFT, BASELINE);
}

function drawVictoryState() {
  background(5, 30, 20);
  drawGridOverlay();

  noStroke();
  fill(0, 255, 180);
  textSize(26);
  textAlign(CENTER, CENTER);
  text("BIOSPHERE STABILIZED", width / 2, height / 2 - 55);

  fill(200, 255, 230);
  textSize(14);
  text("Sector cleared through Wave " + waveNumber + ". Final Score: " + score, width / 2, height / 2 - 15);
  text("DEFENSE COMPLETE — CORE SECURE.", width / 2, height / 2 + 85);

  fill(255, 255, 255, sin(frameCount * 0.15) * 127 + 128);
  text(">> PRESS [R] TO REBOOT SYSTEM CACHE <<", width / 2, height / 2 + 35);

  textAlign(LEFT, BASELINE);
}

function mousePressed() {
  initAudio();

  if (gameState === "RUNNING") {
    for (let i = corruptionNodes.length - 1; i >= 0; i--) {
      let node = corruptionNodes[i];
      if (node.isHovered(mouseX, mouseY)) {
        node.hp--;

        if (node.hp <= 0) {
          let burstCol = node.kind === "HEAVY"
            ? color(255, 140, 0)
            : node.kind === "DASHER"
              ? color(190, 80, 255)
              : color(255, 0, 128);

          spawnBurst(node.x, node.y, burstCol, 15);
          shockwaves.push(new Shockwave(node.x, node.y, 48, burstCol));
          corruptionNodes.splice(i, 1);
          score += node.points;
          stabilityLevel = min(100, stabilityLevel + 3);
          triggerSound("hit");
        } else {
          spawnBurst(node.x, node.y, color(255, 230, 150), 7);
          triggerSound("armor");
        }
        break;
      }
    }
  }
}

function keyPressed() {
  initAudio();

  if (gameState === "MENU" || keyCode === ENTER) {
    gameState = "RUNNING";
  } else if (gameState === "RUNNING" || key === " ") {
    if (corruptionNodes.length > 0 || purgeCooldown === 0) {
      let clearedCount = corruptionNodes.length;
      for (let node of corruptionNodes) {
        spawnBurst(node.x, node.y, color(0, 255, 180), 8);
      }
      shockwaves.push(new Shockwave(width / 2, height / 2, 260, color(0, 255, 180)));

      score += clearedCount * 10;
      corruptionNodes = [];
      stabilityLevel -= 15;
      screenShakeTimer = 12;
      flashAlpha = 55;
      triggerSound("purge");

      if (purgeCooldown === 0) {
        score += 30;
        purgeCooldown = 180;
      }
    }
  } else if ((gameState === "OVERLOAD" || gameState === "VICTORY") || (key === "r" || key === "R")) {
    resetSystem();
  }
}