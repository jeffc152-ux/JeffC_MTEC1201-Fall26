/*
  Name: Jeffery Chong
  Title: Cybernetic Biosphere: Core Defense (Final Project WIP #1)
  Goal: Neutralize incoming corruption nodes before they breach the central core.

  User Instructions:
  - [MENU]: Press [ENTER] to initialize the defense system.
  - [RUNNING]: Move the mouse to aim crosshairs and click nodes to neutralize them
    (+20 pts, +3% stability). Press [SPACEBAR] to clear active nodes at a stability
    cost (with a 3-second purge cooldown bonus).
  - [OVERLOAD / VICTORY]: Press [R] to reset the system cache and return to the menu.
*/

let gameState = "MENU"; // "MENU", "RUNNING", "OVERLOAD", "VICTORY"
let corePulseSize = 30;
let signalVelocity = 1.4;
let stabilityLevel = 100;
let score = 0;
let purgeCooldown = 0; // Frames remaining (180 frames = ~3 seconds at 60fps)
let screenShakeTimer = 0;

let telemetryParticles = [];
let corruptionNodes = [];

class CorruptionNode {
  constructor(angle, spawnDist) {
    this.x = width / 2 + cos(angle) * spawnDist;
    this.y = height / 2 + sin(angle) * spawnDist;
    this.baseSize = 26;
    this.speed = random(1.8, 2.9);
  }

  update() {
    let angleToCenter = atan2(height / 2 - this.y, width / 2 - this.x);
    this.x += cos(angleToCenter) * this.speed;
    this.y += sin(angleToCenter) * this.speed;
  }

  display() {
    let pulseGlow = this.baseSize + sin(frameCount * 0.2) * 5;

    // Outer pulsing aura
    noFill();
    stroke(255, 0, 128, 90);
    strokeWeight(3);
    ellipse(this.x, this.y, pulseGlow, pulseGlow);

    // Core node body
    fill(255, 0, 128, 220);
    stroke(255, 255, 255, 190);
    strokeWeight(1.5);
    ellipse(this.x, this.y, this.baseSize, this.baseSize);
  }

  hasReachedCore(coreRadius) {
    return dist(this.x, this.y, width / 2, height / 2) < coreRadius;
  }

  isHovered(mx, my) {
    // Generous hit radius for responsive clicking
    return dist(mx, my, this.x, this.y) < this.baseSize * 0.75;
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
    let offsetX = random(-4, 4);
    let offsetY = random(-4, 4);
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

  pop();
}

function initializeParticles() {
  telemetryParticles = [];
  for (let i = 0; i < 40; i++) {
    telemetryParticles.push({
      x: random(width),
      y: random(height),
      speed: random(0.5, 2),
      size: random(2, 5)
    });
  }
}

function drawGridOverlay() {
  stroke(0, 150, 255, 40);
  strokeWeight(1);
  for (let i = 0; i < width; i += width / 12) {
    line(i, 0, i, height);
  }
  for (let j = 0; j < height; j += height / 8) {
    line(0, j, width, j);
  }
}

// Resets all game variables and returns to the starting menu state
function resetSystem() {
  gameState = "MENU";
  corePulseSize = 30;
  signalVelocity = 1.4;
  stabilityLevel = 100;
  score = 0;
  purgeCooldown = 0;
  screenShakeTimer = 0;
  corruptionNodes = [];
  initializeParticles();
}

function drawMenuState() {
  background(10, 15, 25);
  drawGridOverlay();

  noStroke();
  fill(0, 255, 180);
  textSize(28);
  textAlign(CENTER, CENTER);
  text("CYBERNETIC BIOSPHERE", width / 2, height / 2 - 85);
  text("CORE DEFENSE - MK II", width / 2, height / 2 - 50);

  fill(0, 150, 255);
  textSize(14);
  text("Objective: Click nodes before they breach the central core (Reach 500 pts to win).", width / 2, height / 2 - 10);
  text("Status: SYSTEM STANDBY", width / 2, height / 2 + 25);

  textSize(12);
  fill(140, 180, 210);
  text("Tip: [SPACE] clears nodes immediately at a stability cost; cooldown enables bonus purge.", width / 2, height / 2 + 125);

  fill(255, 255, 255, sin(frameCount * 0.1) * 127 + 128);
  textSize(14);
  text(">> PRESS [ENTER] TO INITIALIZE SYSTEM <<", width / 2, height / 2 + 75);

  textAlign(LEFT, BASELINE);
}

function drawRunningState() {
  background(10, 15, 25, 75);
  drawGridOverlay();

  if (purgeCooldown > 0) {
    purgeCooldown--;
  }

  // Update and render background telemetry particles
  noStroke();
  for (let p of telemetryParticles) {
    p.y -= p.speed;
    if (p.y < 0) {
      p.y = height;
    }
    fill(0, 255, 180, 100);
    ellipse(p.x, p.y, p.size, p.size);
  }

  // Spawn new CorruptionNode instances periodically up to a cap
  if (frameCount % 55 === 0 && corruptionNodes.length < 12) {
    let spawnAngle = random(TWO_PI);
    let spawnDist = max(width, height) * 0.55;
    corruptionNodes.push(new CorruptionNode(spawnAngle, spawnDist));
  }

  // Update nodes and check for core breaches
  for (let i = corruptionNodes.length - 1; i >= 0; i--) {
    let node = corruptionNodes[i];
    node.update();
    node.display();

    if (node.hasReachedCore(corePulseSize * 0.5)) {
      corruptionNodes.splice(i, 1);
      stabilityLevel -= 20;
      screenShakeTimer = 18;
    }
  }

  // Animate central core pulse rings
  corePulseSize += signalVelocity;
  if (corePulseSize > 120) {
    corePulseSize = 30;
  }

  noFill();
  stroke(0, 255, 180, 130);
  strokeWeight(2);
  ellipse(width / 2, height / 2, corePulseSize, corePulseSize);
  ellipse(width / 2, height / 2, corePulseSize * 0.5, corePulseSize * 0.5);

  // Detect hover over any node for reticle feedback
  let hoveringNode = false;
  for (let node of corruptionNodes) {
    if (node.isHovered(mouseX, mouseY)) {
      hoveringNode = true;
      break;
    }
  }

  // Draw mouse trail and crosshairs
  stroke(255, 0, 128, 150);
  strokeWeight(1.5);
  line(mouseX, mouseY, pmouseX, pmouseY);

  if (hoveringNode) {
    stroke(0, 255, 180, 230);
    noFill();
    ellipse(mouseX, mouseY, 34, 34);
  } else {
    stroke(0, 150, 255, 200);
  }
  line(mouseX - 20, mouseY, mouseX + 20, mouseY);
  line(mouseX, mouseY - 20, mouseX, mouseY + 20);

  // HUD readout
  noStroke();
  fill(0, 150, 255);
  textSize(12);
  text("SYSTEM: ACTIVE", 20, 30);
  text("SCORE: " + score + " / 500", 20, 50);
  text("STABILITY: " + max(0, int(stabilityLevel)) + "%", 20, 70);
  text("[CLICK] NEUTRALIZE NODE", 20, height - 20);

  if (purgeCooldown === 0) {
    fill(0, 255, 180);
    text("[SPACE] PURGE READY", 720, height - 20);
  } else {
    fill(120, 140, 170);
    text("PURGE COOLDOWN: " + ceil(purgeCooldown / 60) + "s", 680, height - 20);
  }

  // Check end conditions
  if (stabilityLevel <= 0) {
    gameState = "OVERLOAD";
  } else if (score >= 500) {
    gameState = "VICTORY";
  }
}

function drawOverloadState() {
  background(40, 5, 10);
  drawGridOverlay();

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
  text("Corruption breached the core. Final Score: " + score, width / 2, height / 2 + 80);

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
  text("Sector stabilized. Final Score: " + score, width / 2, height / 2 - 15);
  text("DEFENSE COMPLETE — CORE SECURE.", width / 2, height / 2 + 85);

  fill(255, 255, 255, sin(frameCount * 0.15) * 127 + 128);
  text(">> PRESS [R] TO REBOOT SYSTEM CACHE <<", width / 2, height / 2 + 35);

  textAlign(LEFT, BASELINE);
}

function mousePressed() {
  if (gameState === "RUNNING") {
    for (let i = corruptionNodes.length - 1; i >= 0; i--) {
      if (corruptionNodes[i].isHovered(mouseX, mouseY)) {
        corruptionNodes.splice(i, 1);
        score += 20;
        stabilityLevel = min(100, stabilityLevel + 3);
        break;
      }
    }
  }
}

function keyPressed() {
  if (gameState === "MENU" || keyCode === ENTER) {
    gameState = "RUNNING";
  } else if (gameState === "RUNNING" || key === " ") {
    // Clear active nodes and award points before emptying the array
    score += corruptionNodes.length * 10;
    corruptionNodes = [];
    stabilityLevel -= 15;
    screenShakeTimer = 10;

    if (purgeCooldown === 0) {
      score += 30;
      purgeCooldown = 180;
    }
  } else if ((gameState === "OVERLOAD" || gameState === "VICTORY") && (key === "r" || key === "R")) {
    resetSystem();
  }
}