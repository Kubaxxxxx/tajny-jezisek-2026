const TARGET_DATE = new Date(2026, 11, 24, 18, 0, 0); // 24. 12. 2026 18:00
const STORAGE_KEY = "tajny_jezisek_2026_v1";
const MIN_PARTICIPANTS = 3;
const HOLD_DURATION_MS = 750;
const SKY_SHOW_MIN_DELAY_MS = 20000;
const SKY_SHOW_MAX_DELAY_MS = 40000;
const GINGER_MIN_DELAY_MS = 1000;
const GINGER_MAX_DELAY_MS = 30000;

const state = loadState();

let activeRevealedGiver = null;
let activeDrawSignature = null;
let holdTimer = null;
let holdCompleted = false;

function declension(value, one, few, many) {
  if (value === 1) return one;
  if (value >= 2 && value <= 4) return few;
  return many;
}

function padTwo(value) {
  return String(value).padStart(2, "0");
}

function normalizeName(raw) {
  return raw.trim().replace(/\s+/g, " ");
}

function nameKey(name) {
  return name.toLocaleLowerCase("cs");
}

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isValidDraw(draw, participants, exclusions) {
  if (!draw || !Array.isArray(draw.assignments)) return false;
  if (participants.length < MIN_PARTICIPANTS) return false;
  if (draw.assignments.length !== participants.length) return false;

  const participantSet = new Set(participants);
  const givers = new Set();
  const receivers = new Set();

  for (const item of draw.assignments) {
    if (!item || typeof item.giver !== "string" || typeof item.receiver !== "string") {
      return false;
    }
    if (!participantSet.has(item.giver) || !participantSet.has(item.receiver)) {
      return false;
    }
    if (item.giver === item.receiver) return false;
    if (givers.has(item.giver) || receivers.has(item.receiver)) return false;

    const blocked = exclusions.some((ex) => ex.from === item.giver && ex.to === item.receiver);
    if (blocked) return false;

    givers.add(item.giver);
    receivers.add(item.receiver);
  }

  return givers.size === participants.length && receivers.size === participants.length;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { participants: [], exclusions: [], draw: null };
    }

    const parsed = JSON.parse(raw);
    const participants = Array.isArray(parsed.participants)
      ? parsed.participants.filter((item) => typeof item === "string" && normalizeName(item).length > 0)
      : [];

    const uniqueParticipants = [];
    const seen = new Set();
    for (const p of participants) {
      const clean = normalizeName(p);
      const key = nameKey(clean);
      if (!seen.has(key)) {
        seen.add(key);
        uniqueParticipants.push(clean);
      }
    }

    const validSet = new Set(uniqueParticipants);
    const exclusions = Array.isArray(parsed.exclusions)
      ? parsed.exclusions.filter(
          (ex) =>
            ex &&
            typeof ex.from === "string" &&
            typeof ex.to === "string" &&
            validSet.has(ex.from) &&
            validSet.has(ex.to) &&
            ex.from !== ex.to
        )
      : [];

    const draw = isValidDraw(parsed.draw, uniqueParticipants, exclusions)
      ? {
          code: typeof parsed.draw.code === "string" ? parsed.draw.code : "EXP-2026-0000",
          createdAt: typeof parsed.draw.createdAt === "string" ? parsed.draw.createdAt : new Date().toISOString(),
          assignments: parsed.draw.assignments.map((a, idx) => ({
            giver: a.giver,
            receiver: a.receiver,
            ticketCode: typeof a.ticketCode === "string" ? a.ticketCode : `EXP-${padTwo(idx + 1)}-2026`,
            revealed: Boolean(a.revealed)
          }))
        }
      : null;

    return { participants: uniqueParticipants, exclusions, draw };
  } catch (err) {
    console.warn("Nepodařilo se načíst data z localStorage:", err);
    return { participants: [], exclusions: [], draw: null };
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Nepodařilo se uložit data do localStorage:", err);
  }
}

function showMessage(elementId, text, type = "error") {
  const el = document.getElementById(elementId);
  el.textContent = text;
  el.className = `form-msg form-msg--${type}`;
  el.hidden = false;
}

function hideMessage(elementId) {
  const el = document.getElementById(elementId);
  el.hidden = true;
  el.textContent = "";
}

/* Padající sníh */
function initSnow() {
  const layer = document.getElementById("snow-layer");
  if (!layer) return;

  const flakeCount = 52;
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < flakeCount; i += 1) {
    const flake = document.createElement("span");
    flake.className = "snowflake";

    const size = (2.5 + Math.random() * 4.5).toFixed(1);
    const x = (Math.random() * 100).toFixed(2);
    const duration = (8 + Math.random() * 11).toFixed(2);
    const delay = (-Math.random() * 20).toFixed(2);
    const drift = ((Math.random() - 0.5) * 80).toFixed(1);
    const opacity = (0.35 + Math.random() * 0.55).toFixed(2);

    flake.style.setProperty("--size", `${size}px`);
    flake.style.setProperty("--x", `${x}%`);
    flake.style.setProperty("--duration", `${duration}s`);
    flake.style.setProperty("--delay", `${delay}s`);
    flake.style.setProperty("--drift", `${drift}px`);
    flake.style.setProperty("--opacity", opacity);

    fragment.appendChild(flake);
  }

  layer.appendChild(fragment);
}

/* Plynulý pohyb skřítků v SVG pozadí */
function initElvesAnimation() {
  const elf1 = document.getElementById("elf-1");
  const elf2 = document.getElementById("elf-2");
  const elf3 = document.getElementById("elf-3");
  const elf4 = document.getElementById("elf-4");
  const elf5 = document.getElementById("elf-5");
  const elf6 = document.getElementById("elf-6");
  const lantern2 = document.getElementById("elf-2-lantern");
  const lantern5 = document.getElementById("elf-5-lantern");
  const arm6 = document.getElementById("elf-6-arm");

  if (!elf1 || !elf2 || !elf3 || !elf4 || !elf5 || !elf6) return;

  const walkers = [
    { el: elf1, x: 270, minX: 235, maxX: 430, speed: 34, dir: 1, baseY: 838, scale: 1.3, bounceFreq: 7.5, bounceAmp: 6, tiltAmp: 5 },
    { el: elf2, x: 78, minX: 35, maxX: 118, speed: 22, dir: 1, baseY: 850, scale: 1.22, bounceFreq: 5.5, bounceAmp: 4, tiltAmp: 3.5 },
    { el: elf3, x: 380, minX: 250, maxX: 1240, speed: 58, dir: 1, baseY: 842, scale: 1.16, bounceFreq: 6.2, bounceAmp: 3.2, tiltAmp: 2.2 },
    { el: elf4, x: 1160, minX: 1030, maxX: 1260, speed: 28, dir: -1, baseY: 848, scale: 1.24, bounceFreq: 6, bounceAmp: 5, tiltAmp: 6 }
  ];

  let lastTime = performance.now();

  function tick(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const t = now / 1000;

    for (const w of walkers) {
      w.x += w.speed * w.dir * dt;
      if (w.x >= w.maxX) {
        w.x = w.maxX;
        w.dir = -1;
      } else if (w.x <= w.minX) {
        w.x = w.minX;
        w.dir = 1;
      }

      const slopeY = Math.sin(w.x * 0.0065) * 4.5;
      const stepBounce = Math.abs(Math.sin(t * w.bounceFreq)) * w.bounceAmp;
      const tilt = Math.sin(t * w.bounceFreq) * w.tiltAmp;
      const y = w.baseY + slopeY - stepBounce;

      w.el.setAttribute(
        "transform",
        `translate(${w.x.toFixed(1)}, ${y.toFixed(1)}) scale(${(w.scale * w.dir).toFixed(2)}, ${w.scale.toFixed(2)}) rotate(${tilt.toFixed(1)})`
      );
    }

    const elf5X = 1234 + Math.sin(t * 0.9) * 26;
    const elf5Dir = Math.cos(t * 0.9) >= 0 ? 1 : -1;
    const elf5Bounce = Math.abs(Math.sin(t * 5.2)) * 3.5;
    const elf5Tilt = Math.sin(t * 2.6) * 4;
    elf5.setAttribute(
      "transform",
      `translate(${elf5X.toFixed(1)}, ${(838 - elf5Bounce).toFixed(1)}) scale(${(1.24 * elf5Dir).toFixed(2)}, 1.24) rotate(${elf5Tilt.toFixed(1)})`
    );

    const elf6Jump = Math.abs(Math.sin(t * 4.2)) * 10;
    const elf6Tilt = Math.sin(t * 4.2) * 5;
    elf6.setAttribute(
      "transform",
      `translate(1352, ${(844 - elf6Jump).toFixed(1)}) scale(-1.28, 1.28) rotate(${elf6Tilt.toFixed(1)})`
    );

    if (lantern2) {
      const swing2 = Math.sin(t * 3.8) * 16;
      lantern2.setAttribute("transform", `rotate(${swing2.toFixed(1)} 22 -50)`);
    }

    if (lantern5) {
      const swing5 = Math.sin(t * 3.2 + 1.1) * 18;
      lantern5.setAttribute("transform", `rotate(${swing5.toFixed(1)} 19 -48)`);
    }

    if (arm6) {
      const wave = -14 + Math.sin(t * 7.5) * 24;
      arm6.setAttribute("transform", `rotate(${wave.toFixed(1)} -6 -32)`);
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

/* Sekvence: zrzavý nasvalený kluk přijde a řekne "Mám kouty" (v rozmezí 1–30 s) */
let gingerRaf = null;
let gingerTimeout = null;
let gingerRunId = 0;

function getRandomGingerDelay() {
  return Math.round(
    GINGER_MIN_DELAY_MS + Math.random() * (GINGER_MAX_DELAY_MS - GINGER_MIN_DELAY_MS)
  );
}

function scheduleNextGingerGuy() {
  if (gingerTimeout !== null) {
    clearTimeout(gingerTimeout);
  }
  gingerTimeout = setTimeout(() => {
    gingerTimeout = null;
    playGingerGuyShow();
  }, getRandomGingerDelay());
}

function playGingerGuyShow() {
  const group = document.getElementById("ginger-guy-group");
  const body = document.getElementById("ginger-guy-body");
  const armLeft = document.getElementById("ginger-arm-left");
  const armRight = document.getElementById("ginger-arm-right");
  const speech = document.getElementById("ginger-speech");

  if (!group || !body || !armLeft || !armRight || !speech) return;

  if (gingerTimeout !== null) {
    clearTimeout(gingerTimeout);
    gingerTimeout = null;
  }

  if (gingerRaf !== null) {
    cancelAnimationFrame(gingerRaf);
    gingerRaf = null;
  }

  gingerRunId += 1;
  const currentRun = gingerRunId;

  const offX = 1510;
  const stopX = 1295;
  const baseY = 858;
  const baseScale = 1.38;

  group.setAttribute("opacity", "1");
  speech.setAttribute("opacity", "0");
  speech.setAttribute("transform", "translate(-14, -158) scale(0.01)");

  const startTime = performance.now();

  function step(now) {
    if (currentRun !== gingerRunId) return;
    const elapsed = (now - startTime) / 1000;

    // 1) Příchod zprava na scénu (0.0s – 1.7s)
    if (elapsed < 1.7) {
      const p = elapsed / 1.7;
      const ease = 1 - (1 - p) * (1 - p);
      const x = offX + (stopX - offX) * ease;
      const bounce = Math.abs(Math.sin(elapsed * 8.5)) * 6;
      const tilt = Math.sin(elapsed * 8.5) * 3.5;

      group.setAttribute("transform", `translate(${x.toFixed(1)}, ${(baseY - bounce).toFixed(1)})`);
      body.setAttribute("transform", `scale(${baseScale}) rotate(${tilt.toFixed(1)})`);
      armLeft.setAttribute("transform", `rotate(${(Math.sin(elapsed * 8.5) * 6).toFixed(1)} -19 -53)`);
      armRight.setAttribute("transform", `rotate(${(-Math.sin(elapsed * 8.5) * 6).toFixed(1)} 19 -53)`);
      speech.setAttribute("opacity", "0");
    }
    // 2) Zastaví se, flexí svaly a řekne "Mám kouty" (1.7s – 5.8s)
    else if (elapsed < 5.8) {
      const ft = elapsed - 1.7;
      const flexPulse = Math.sin(ft * 6.5);
      const bodyPop = 1 + Math.abs(flexPulse) * 0.04;

      group.setAttribute("transform", `translate(${stopX}, ${baseY})`);
      body.setAttribute("transform", `scale(${(baseScale * bodyPop).toFixed(3)})`);

      const armFlex = flexPulse * 14;
      armLeft.setAttribute("transform", `rotate(${(-armFlex).toFixed(1)} -19 -53)`);
      armRight.setAttribute("transform", `rotate(${armFlex.toFixed(1)} 19 -53)`);

      // Pružné vyskočení komiksové bubliny
      const popP = Math.min(1, ft / 0.28);
      const bubbleScale = popP < 1 ? 0.3 + Math.sin(popP * Math.PI * 0.65) * 0.8 : 1 + Math.sin(ft * 4) * 0.03;
      const fadeOut = ft > 3.7 ? Math.max(0, 1 - (ft - 3.7) / 0.4) : 1;

      speech.setAttribute("opacity", fadeOut.toFixed(2));
      speech.setAttribute("transform", `translate(-14, -158) scale(${bubbleScale.toFixed(3)})`);
    }
    // 3) Odchod zpět doprava mimo scénu (5.8s – 7.5s)
    else if (elapsed < 7.5) {
      const p = (elapsed - 5.8) / 1.7;
      const ease = p * p;
      const x = stopX + (offX - stopX) * ease;
      const bounce = Math.abs(Math.sin(elapsed * 8.5)) * 6;
      const tilt = Math.sin(elapsed * 8.5) * 3.5;

      group.setAttribute("transform", `translate(${x.toFixed(1)}, ${(baseY - bounce).toFixed(1)})`);
      body.setAttribute("transform", `scale(${baseScale}) rotate(${tilt.toFixed(1)})`);
      armLeft.setAttribute("transform", `rotate(${(Math.sin(elapsed * 8.5) * 6).toFixed(1)} -19 -53)`);
      armRight.setAttribute("transform", `rotate(${(-Math.sin(elapsed * 8.5) * 6).toFixed(1)} 19 -53)`);
      speech.setAttribute("opacity", "0");
    }
    // 4) Skrytí a naplánování dalšího příchodu za 1–30 s
    else {
      group.setAttribute("opacity", "0");
      speech.setAttribute("opacity", "0");
      gingerRaf = null;
      scheduleNextGingerGuy();
      return;
    }

    gingerRaf = requestAnimationFrame(step);
  }

  gingerRaf = requestAnimationFrame(step);
}

/* Sekvence: pád meteoritu -> Pikachu -> blesk do nebe -> rozsvícení města + polární záře (každých 20–40 s) */
let skyShowRaf = null;
let skyShowTimeout = null;
let skyShowRunId = 0;

function getRandomSkyShowDelay() {
  return Math.round(
    SKY_SHOW_MIN_DELAY_MS + Math.random() * (SKY_SHOW_MAX_DELAY_MS - SKY_SHOW_MIN_DELAY_MS)
  );
}

function scheduleNextSkyShow() {
  if (skyShowTimeout !== null) {
    clearTimeout(skyShowTimeout);
  }
  skyShowTimeout = setTimeout(() => {
    skyShowTimeout = null;
    playMeteorPikachuShow();
  }, getRandomSkyShowDelay());
}

function playMeteorPikachuShow() {
  const scene = document.getElementById("bg-scene");
  const meteor = document.getElementById("meteor-group");
  const crater = document.getElementById("meteor-crater");
  const ring = document.getElementById("impact-ring");
  const pikachu = document.getElementById("pikachu-group");
  const pikachuTail = document.getElementById("pikachu-tail");
  const sparks = document.getElementById("pikachu-sparks");
  const lightning = document.getElementById("lightning-group");
  const skyFlash = document.getElementById("sky-flash");

  if (!scene || !meteor || !crater || !ring || !pikachu || !lightning || !skyFlash) return;

  if (skyShowTimeout !== null) {
    clearTimeout(skyShowTimeout);
    skyShowTimeout = null;
  }

  if (skyShowRaf !== null) {
    cancelAnimationFrame(skyShowRaf);
    skyShowRaf = null;
  }

  skyShowRunId += 1;
  const currentRun = skyShowRunId;

  scene.classList.remove("is-town-lit", "is-aurora-active", "is-shaking");
  meteor.setAttribute("opacity", "0");
  crater.setAttribute("opacity", "0");
  ring.setAttribute("opacity", "0");
  pikachu.setAttribute("opacity", "0");
  sparks.setAttribute("opacity", "0");
  lightning.setAttribute("opacity", "0");
  skyFlash.setAttribute("opacity", "0");

  const startX = 640;
  const startY = -70;
  const targetX = 168;
  const targetY = 828;
  const angleDeg = (Math.atan2(startY - targetY, startX - targetX) * 180) / Math.PI;

  const startTime = performance.now();
  let impacted = false;
  let townLit = false;
  let windDownStarted = false;

  function step(now) {
    if (currentRun !== skyShowRunId) return;
    const elapsed = (now - startTime) / 1000;

    // 1) Pád meteoritu (0.0s – 1.05s)
    if (elapsed <= 1.05) {
      const p = elapsed / 1.05;
      const ease = p * p;
      const x = startX + (targetX - startX) * ease;
      const y = startY + (targetY - startY) * ease;
      const sc = 0.65 + 0.55 * ease;
      meteor.setAttribute("opacity", "1");
      meteor.setAttribute(
        "transform",
        `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${angleDeg.toFixed(1)}) scale(${sc.toFixed(2)})`
      );
    } else {
      meteor.setAttribute("opacity", "0");
      if (!impacted) {
        impacted = true;
        crater.setAttribute("opacity", "1");
        scene.classList.add("is-shaking");
        setTimeout(() => scene.classList.remove("is-shaking"), 450);
      }
    }

    // 2) Rázová vlna dopadu (1.05s – 1.65s)
    if (elapsed >= 1.05 && elapsed <= 1.65) {
      const rp = (elapsed - 1.05) / 0.6;
      ring.setAttribute("opacity", (1 - rp).toFixed(2));
      ring.setAttribute("rx", (16 + rp * 125).toFixed(1));
      ring.setAttribute("ry", (6 + rp * 34).toFixed(1));
    } else {
      ring.setAttribute("opacity", "0");
    }

    // 3) Výskok Pikachua z meteoritu (1.25s – 1.95s)
    if (elapsed >= 1.25 && elapsed < 1.95) {
      const pp = (elapsed - 1.25) / 0.7;
      const arc = Math.sin(pp * Math.PI) * 56;
      const scale = 0.15 + Math.min(1, pp * 1.15) * 1.3;
      const py = 832 - arc;
      pikachu.setAttribute("opacity", "1");
      pikachu.setAttribute("transform", `translate(${targetX}, ${py.toFixed(1)}) scale(${scale.toFixed(2)})`);
    }

    // 4) Nabíjení blesku na tvářičkách (1.95s – 2.7s)
    if (elapsed >= 1.95 && elapsed < 2.7) {
      const cp = elapsed - 1.95;
      const jitterX = Math.sin(cp * 55) * 2.2;
      const squat = Math.sin(cp * 24) * 3;
      pikachu.setAttribute("opacity", "1");
      pikachu.setAttribute(
        "transform",
        `translate(${(targetX + jitterX).toFixed(1)}, ${(832 + squat).toFixed(1)}) scale(1.45)`
      );
      sparks.setAttribute("opacity", Math.sin(cp * 42) > -0.2 ? "1" : "0.25");
    }

    // 5) Seslání blesku do nebe + rozsvícení města + polární záře (2.7s – 3.55s)
    if (elapsed >= 2.7 && elapsed < 3.55) {
      const bp = (elapsed - 2.7) / 0.85;
      const leap = Math.sin(Math.min(1, bp * 1.4) * Math.PI) * 24;
      pikachu.setAttribute("opacity", "1");
      pikachu.setAttribute("transform", `translate(${targetX}, ${(832 - leap).toFixed(1)}) scale(1.48)`);

      const flicker = Math.sin(bp * 36) > -0.35 ? 1 : 0.25;
      const fadeOut = bp > 0.7 ? (1 - bp) / 0.3 : 1;
      lightning.setAttribute("opacity", (flicker * fadeOut).toFixed(2));
      sparks.setAttribute("opacity", fadeOut.toFixed(2));

      const flashAlpha = bp < 0.22 ? 0.52 * (1 - bp / 0.22) : bp < 0.45 ? 0.24 : 0;
      skyFlash.setAttribute("opacity", flashAlpha.toFixed(2));

      if (!townLit && bp >= 0.14) {
        townLit = true;
        scene.classList.add("is-town-lit", "is-aurora-active");
      }
    }

    // 6) Po blesku: Pikachu poskakuje u kráteru pod polární září (3.55s – 13.5s)
    if (elapsed >= 3.55 && elapsed < 13.5) {
      lightning.setAttribute("opacity", "0");
      skyFlash.setAttribute("opacity", "0");

      const idleT = elapsed - 3.55;
      const hop = Math.abs(Math.sin(idleT * 3.1)) * 7;
      const tilt = Math.sin(idleT * 3.1) * 3.5;
      pikachu.setAttribute("opacity", "1");
      pikachu.setAttribute(
        "transform",
        `translate(${targetX}, ${(832 - hop).toFixed(1)}) scale(1.45) rotate(${tilt.toFixed(1)})`
      );

      if (pikachuTail) {
        const wag = Math.sin(idleT * 6.5) * 9;
        pikachuTail.setAttribute("transform", `rotate(${wag.toFixed(1)} 11 -12)`);
      }

      const sparkPulse = Math.sin(idleT * 1.7) > 0.94 ? 0.9 : 0;
      sparks.setAttribute("opacity", sparkPulse.toFixed(2));
    }

    // 7) Plynulé doznívání zpět do klidné noci před dalším cyklem (13.5s – 15.2s)
    if (elapsed >= 13.5 && elapsed < 15.2) {
      if (!windDownStarted) {
        windDownStarted = true;
        scene.classList.remove("is-town-lit", "is-aurora-active");
        sparks.setAttribute("opacity", "0");
      }

      const fp = (elapsed - 13.5) / 1.7;
      const remain = Math.max(0, 1 - fp);
      pikachu.setAttribute("opacity", remain.toFixed(2));
      crater.setAttribute("opacity", remain.toFixed(2));
    }

    // 8) Konec jedné scény – naplánování dalšího meteoritu za 20–40 s
    if (elapsed >= 15.2) {
      pikachu.setAttribute("opacity", "0");
      crater.setAttribute("opacity", "0");
      sparks.setAttribute("opacity", "0");
      lightning.setAttribute("opacity", "0");
      skyFlash.setAttribute("opacity", "0");
      skyShowRaf = null;
      scheduleNextSkyShow();
      return;
    }

    skyShowRaf = requestAnimationFrame(step);
  }

  skyShowRaf = requestAnimationFrame(step);
}

/* Odpočet */
function updateCountdown() {
  const now = new Date();
  const diff = TARGET_DATE.getTime() - now.getTime();

  const grid = document.getElementById("countdown-grid");
  const doneEl = document.getElementById("countdown-done");

  if (diff <= 0) {
    grid.hidden = true;
    doneEl.hidden = false;
    return;
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  document.getElementById("cd-days").textContent = padTwo(days);
  document.getElementById("cd-hours").textContent = padTwo(hours);
  document.getElementById("cd-minutes").textContent = padTwo(minutes);
  document.getElementById("cd-seconds").textContent = padTwo(seconds);

  document.getElementById("cd-days-label").textContent = declension(days, "den", "dny", "dní");
  document.getElementById("cd-hours-label").textContent = declension(hours, "hodina", "hodiny", "hodin");
  document.getElementById("cd-minutes-label").textContent = declension(minutes, "minuta", "minuty", "minut");
  document.getElementById("cd-seconds-label").textContent = declension(seconds, "sekunda", "sekundy", "sekund");
}

/* Losovací algoritmus (náhodný backtracking s výběrem nejvíce omezeného účastníka) */
function createValidDraw(participants, exclusions) {
  if (participants.length < MIN_PARTICIPANTS) return null;

  const forbidden = new Map();
  for (const p of participants) {
    forbidden.set(p, new Set([p]));
  }
  for (const ex of exclusions) {
    if (forbidden.has(ex.from)) {
      forbidden.get(ex.from).add(ex.to);
    }
  }

  const allowed = new Map();
  for (const giver of participants) {
    const blocked = forbidden.get(giver);
    const options = participants.filter((receiver) => !blocked.has(receiver));
    if (options.length === 0) return null;
    allowed.set(giver, options);
  }

  for (const receiver of participants) {
    const hasPossibleGiver = participants.some((giver) => !forbidden.get(giver).has(receiver));
    if (!hasPossibleGiver) return null;
  }

  const assignment = new Map();
  const usedReceivers = new Set();
  const unassigned = new Set(shuffleArray(participants));
  let steps = 0;
  const maxSteps = 50000;

  function backtrack() {
    if (unassigned.size === 0) return true;
    steps += 1;
    if (steps > maxSteps) return false;

    let selectedGiver = null;
    let selectedOptions = null;

    for (const giver of unassigned) {
      const options = allowed.get(giver).filter((r) => !usedReceivers.has(r));
      if (options.length === 0) return false;
      if (!selectedOptions || options.length < selectedOptions.length) {
        selectedGiver = giver;
        selectedOptions = options;
        if (options.length === 1) break;
      }
    }

    unassigned.delete(selectedGiver);

    for (const receiver of shuffleArray(selectedOptions)) {
      assignment.set(selectedGiver, receiver);
      usedReceivers.add(receiver);

      if (backtrack()) return true;

      assignment.delete(selectedGiver);
      usedReceivers.delete(receiver);
    }

    unassigned.add(selectedGiver);
    return false;
  }

  if (!backtrack()) return null;

  const assignments = participants.map((giver, idx) => ({
    giver,
    receiver: assignment.get(giver),
    ticketCode: `EXP-${padTwo(idx + 1)}-${Math.floor(100 + Math.random() * 900)}`,
    revealed: false
  }));

  const drawObj = {
    code: `EXP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
    createdAt: new Date().toISOString(),
    assignments
  };

  return isValidDraw(drawObj, participants, exclusions) ? drawObj : null;
}

function invalidateDrawIfPresent() {
  if (!state.draw) return;
  state.draw = null;
  showMessage("draw-msg", "Seznam účastníků nebo výjimek se změnil – předchozí losování bylo zrušeno.", "error");
}

function formatCzechDateTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("cs-CZ", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getDrawSignature(draw) {
  return draw ? `${draw.code}|${draw.createdAt}` : null;
}

/* Vykreslování */
function renderParticipants() {
  const list = document.getElementById("participant-list");
  const empty = document.getElementById("participant-empty");
  const countEl = document.getElementById("participant-count");

  const count = state.participants.length;
  countEl.textContent = `${count} ${declension(count, "účastník", "účastníci", "účastníků")}`;

  list.replaceChildren();
  empty.hidden = count > 0;

  for (const name of state.participants) {
    const li = document.createElement("li");
    li.className = "participant-chip";

    const span = document.createElement("span");
    span.className = "participant-chip__name";
    span.textContent = name;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "participant-chip__remove";
    btn.textContent = "×";
    btn.title = `Odebrat účastníka ${name}`;
    btn.setAttribute("aria-label", `Odebrat účastníka ${name}`);
    btn.addEventListener("click", () => removeParticipant(name));

    li.append(span, btn);
    list.appendChild(li);
  }
}

function populateSelect(selectEl, previousValue, placeholderText) {
  selectEl.replaceChildren();

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = placeholderText;
  selectEl.appendChild(placeholder);

  for (const name of state.participants) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    selectEl.appendChild(opt);
  }

  selectEl.value = state.participants.includes(previousValue) ? previousValue : "";
}

function renderExclusions() {
  const giverSelect = document.getElementById("exclusion-giver");
  const receiverSelect = document.getElementById("exclusion-receiver");
  const submitBtn = document.getElementById("exclusion-submit");
  const mutualCheckbox = document.getElementById("exclusion-mutual");
  const hint = document.getElementById("exclusion-hint");
  const list = document.getElementById("exclusion-list");
  const empty = document.getElementById("exclusion-empty");
  const countEl = document.getElementById("exclusion-count");

  const hasEnough = state.participants.length >= 2;
  giverSelect.disabled = !hasEnough;
  receiverSelect.disabled = !hasEnough;
  submitBtn.disabled = !hasEnough;
  mutualCheckbox.disabled = !hasEnough;
  hint.hidden = hasEnough;

  populateSelect(giverSelect, giverSelect.value, "— vyber —");
  populateSelect(receiverSelect, receiverSelect.value, "— vyber —");

  const count = state.exclusions.length;
  countEl.textContent = `${count} ${declension(count, "výjimka", "výjimky", "výjimek")}`;

  list.replaceChildren();
  empty.hidden = !hasEnough || count > 0;

  state.exclusions.forEach((ex, index) => {
    const li = document.createElement("li");
    li.className = "item-list__row";

    const pair = document.createElement("span");
    pair.className = "item-list__pair";

    const fromSpan = document.createElement("strong");
    fromSpan.textContent = ex.from;

    const arrow = document.createElement("span");
    arrow.className = "pair-arrow";
    arrow.textContent = "✕→";
    arrow.setAttribute("aria-label", "nesmí vylosovat");

    const toSpan = document.createElement("strong");
    toSpan.textContent = ex.to;

    pair.append(fromSpan, arrow, toSpan);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn--remove";
    btn.textContent = "Smazat";
    btn.setAttribute("aria-label", `Smazat výjimku ${ex.from} nesmí vylosovat ${ex.to}`);
    btn.addEventListener("click", () => removeExclusion(index));

    li.append(pair, btn);
    list.appendChild(li);
  });
}

function renderDraw() {
  const statusPill = document.getElementById("draw-status-pill");
  const summary = document.getElementById("draw-summary");
  const runBtn = document.getElementById("draw-run-btn");
  const resetBtn = document.getElementById("draw-reset-btn");
  const stamp = document.getElementById("draw-stamp");
  const codeEl = document.getElementById("draw-code");
  const timeEl = document.getElementById("draw-time");
  const stampText = document.getElementById("draw-stamp-text");

  const count = state.participants.length;
  const canDraw = count >= MIN_PARTICIPANTS;

  runBtn.disabled = !canDraw;

  if (!canDraw) {
    const missing = MIN_PARTICIPANTS - count;
    statusPill.textContent = "Čeká na účastníky";
    statusPill.classList.remove("count-pill--ready");
    summary.textContent = `Pro spuštění losování přidej ještě alespoň ${missing} ${declension(
      missing,
      "účastníka",
      "účastníky",
      "účastníků"
    )} (minimum jsou ${MIN_PARTICIPANTS}).`;
    runBtn.textContent = "Vylosovat dvojice";
    resetBtn.hidden = true;
    stamp.hidden = true;
    return;
  }

  if (state.draw) {
    const total = state.draw.assignments.length;
    statusPill.textContent = "Vylosováno";
    statusPill.classList.add("count-pill--ready");
    summary.textContent =
      "Tajné dvojice jsou uložené a zamčené. Chceš-li rozdat nové kombinace, klikni na „Vylosovat znovu“.";
    runBtn.textContent = "Vylosovat znovu";
    resetBtn.hidden = false;

    codeEl.textContent = `LOS: ${state.draw.code}`;
    timeEl.textContent = `Vylosováno ${formatCzechDateTime(state.draw.createdAt)}`;
    stampText.textContent = `Připraveno ${total} ${declension(
      total,
      "tajná jízdenka",
      "tajné jízdenky",
      "tajných jízdenek"
    )}. Nikdo nevylosoval sám sebe, všechny výjimky jsou dodrženy a každý obdrží dárek právě od jednoho člověka.`;
    stamp.hidden = false;
  } else {
    const exCount = state.exclusions.length;
    statusPill.textContent = "Připraveno k losování";
    statusPill.classList.remove("count-pill--ready");
    summary.textContent = `Připraveno ${count} ${declension(
      count,
      "účastník",
      "účastníci",
      "účastníků"
    )} a ${exCount} ${declension(
      exCount,
      "výjimka",
      "výjimky",
      "výjimek"
    )}. Výsledky zůstanou skryté, dokud si je jednotliví účastníci neotevřou.`;
    runBtn.textContent = "Vylosovat dvojice";
    resetBtn.hidden = true;
    stamp.hidden = true;
  }
}

function updateRevealProgress() {
  if (!state.draw) return;

  const total = state.draw.assignments.length;
  const revealedCount = state.draw.assignments.filter((a) => a.revealed).length;
  const percent = total > 0 ? Math.round((revealedCount / total) * 100) : 0;

  document.getElementById("reveal-progress-pill").textContent = `${revealedCount} / ${total} vyzvednuto`;
  document.getElementById("reveal-progress-fill").style.width = `${percent}%`;

  const statusList = document.getElementById("reveal-status-list");
  statusList.replaceChildren();

  for (const item of state.draw.assignments) {
    const li = document.createElement("li");
    li.className = item.revealed ? "status-chip status-chip--done" : "status-chip";
    li.textContent = item.revealed ? `✓ ${item.giver}` : item.giver;
    statusList.appendChild(li);
  }
}

function populateRevealSelect(previousValue) {
  const select = document.getElementById("reveal-select");
  select.replaceChildren();

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "— vyber své jméno —";
  select.appendChild(placeholder);

  if (!state.draw) return;

  for (const item of state.draw.assignments) {
    const opt = document.createElement("option");
    opt.value = item.giver;
    opt.textContent = item.revealed ? `${item.giver} (už zobrazeno)` : item.giver;
    select.appendChild(opt);
  }

  const stillExists = state.draw.assignments.some((a) => a.giver === previousValue);
  select.value = stillExists ? previousValue : "";
  document.getElementById("reveal-hold-btn").disabled = !select.value;
}

function renderReveal() {
  const section = document.getElementById("reveal-section");
  if (!section) return;

  const signature = getDrawSignature(state.draw);
  if (!state.draw) {
    activeDrawSignature = null;
    hideRevealedCard(false);
    section.hidden = true;
    return;
  }

  if (activeDrawSignature !== signature) {
    activeDrawSignature = signature;
    hideRevealedCard(false);
  }

  section.hidden = false;
  updateRevealProgress();

  const select = document.getElementById("reveal-select");
  populateRevealSelect(select.value);
}

function renderAll() {
  renderParticipants();
  renderExclusions();
  renderDraw();
  renderReveal();
}

/* Akce */
function addParticipant(event) {
  event.preventDefault();
  const input = document.getElementById("participant-name");
  const cleanName = normalizeName(input.value);

  if (!cleanName) {
    showMessage("participant-msg", "Zadej prosím jméno účastníka.");
    input.focus();
    return;
  }

  const exists = state.participants.some((p) => nameKey(p) === nameKey(cleanName));
  if (exists) {
    showMessage("participant-msg", `Účastník „${cleanName}“ už v seznamu je.`);
    input.select();
    return;
  }

  state.participants.push(cleanName);
  invalidateDrawIfPresent();
  saveState();

  input.value = "";
  showMessage("participant-msg", `Přidán účastník „${cleanName}“.`, "success");
  hideMessage("exclusion-msg");
  renderAll();
  input.focus();
}

function removeParticipant(name) {
  state.participants = state.participants.filter((p) => p !== name);
  const before = state.exclusions.length;
  state.exclusions = state.exclusions.filter((ex) => ex.from !== name && ex.to !== name);
  const removedExclusions = before - state.exclusions.length;

  invalidateDrawIfPresent();
  saveState();

  const extra =
    removedExclusions > 0
      ? ` (smazána ${removedExclusions} ${declension(
          removedExclusions,
          "související výjimka",
          "související výjimky",
          "souvisejících výjimek"
        )})`
      : "";
  showMessage("participant-msg", `Účastník „${name}“ byl odebrán${extra}.`, "success");
  renderAll();
}

function hasExclusion(from, to) {
  return state.exclusions.some((ex) => ex.from === from && ex.to === to);
}

function addExclusion(event) {
  event.preventDefault();
  const giverSelect = document.getElementById("exclusion-giver");
  const receiverSelect = document.getElementById("exclusion-receiver");
  const mutualCheckbox = document.getElementById("exclusion-mutual");

  const from = giverSelect.value;
  const to = receiverSelect.value;
  const mutual = mutualCheckbox.checked;

  if (!from || !to) {
    showMessage("exclusion-msg", "Vyber prosím obě jména.");
    return;
  }

  if (from === to) {
    showMessage("exclusion-msg", "Stejná osoba nemůže vylosovat sama sebe – to je zakázané automaticky.");
    return;
  }

  let added = 0;
  if (!hasExclusion(from, to)) {
    state.exclusions.push({ from, to });
    added += 1;
  }
  if (mutual && !hasExclusion(to, from)) {
    state.exclusions.push({ from: to, to: from });
    added += 1;
  }

  if (added === 0) {
    showMessage("exclusion-msg", "Tato výjimka už je nastavená.");
    return;
  }

  invalidateDrawIfPresent();
  saveState();

  giverSelect.value = "";
  receiverSelect.value = "";
  mutualCheckbox.checked = false;

  const text =
    mutual && added === 2
      ? `Přidána oboustranná výjimka: ${from} ↔ ${to}.`
      : `Přidána výjimka: ${from} nesmí vylosovat ${to}.`;
  showMessage("exclusion-msg", text, "success");
  renderAll();
}

function removeExclusion(index) {
  const removed = state.exclusions[index];
  if (!removed) return;

  state.exclusions.splice(index, 1);
  invalidateDrawIfPresent();
  saveState();
  showMessage("exclusion-msg", `Výjimka ${removed.from} → ${removed.to} byla smazána.`, "success");
  renderAll();
}

function runDraw() {
  if (state.participants.length < MIN_PARTICIPANTS) {
    showMessage("draw-msg", `Přidej alespoň ${MIN_PARTICIPANTS} účastníky.`);
    return;
  }

  const result = createValidDraw(state.participants, state.exclusions);
  if (!result) {
    showMessage(
      "draw-msg",
      "S těmito výjimkami neexistuje platné losování (někdo by nemohl nikoho vylosovat nebo by nezbyl volný příjemce). Zkus některou výjimku odebrat."
    );
    return;
  }

  state.draw = result;
  saveState();
  showMessage("draw-msg", "Losování proběhlo úspěšně! Tajné jízdenky jsou připravené.", "success");
  renderDraw();
  renderReveal();
}

function resetDraw() {
  state.draw = null;
  saveState();
  showMessage("draw-msg", "Losování bylo zrušeno. Můžeš kdykoliv vylosovat nové dvojice.", "success");
  renderDraw();
  renderReveal();
}

/* Bezpečné odhalení jízdenek */
function showGiftTicket(giverName) {
  if (!state.draw) return;
  const assignment = state.draw.assignments.find((a) => a.giver === giverName);
  if (!assignment) return;

  assignment.revealed = true;
  activeRevealedGiver = assignment.giver;
  saveState();

  document.getElementById("reveal-ticket-code").textContent = assignment.ticketCode;
  document.getElementById("reveal-giver").textContent = assignment.giver;
  document.getElementById("reveal-receiver").textContent = assignment.receiver;

  hideMessage("reveal-msg");
  hideMessage("reveal-copy-msg");

  document.getElementById("reveal-picker").hidden = true;
  document.getElementById("reveal-card").hidden = false;

  updateRevealProgress();
  populateRevealSelect("");
}

function hideRevealedCard(showNotice = true) {
  cancelHold(false);
  activeRevealedGiver = null;

  document.getElementById("reveal-ticket-code").textContent = "";
  document.getElementById("reveal-giver").textContent = "";
  document.getElementById("reveal-receiver").textContent = "";

  document.getElementById("reveal-card").hidden = true;
  document.getElementById("reveal-picker").hidden = false;

  const select = document.getElementById("reveal-select");
  select.value = "";
  document.getElementById("reveal-hold-btn").disabled = true;

  hideMessage("reveal-copy-msg");
  if (showNotice) {
    showMessage("reveal-msg", "Výsledek je bezpečně skrytý. Počítač teď můžeš předat dalšímu účastníkovi.", "success");
  } else {
    hideMessage("reveal-msg");
  }
}

function startHold() {
  const select = document.getElementById("reveal-select");
  const holdBtn = document.getElementById("reveal-hold-btn");
  if (!select.value || holdBtn.disabled || holdTimer !== null) return;

  hideMessage("reveal-msg");
  holdCompleted = false;
  holdBtn.classList.add("is-holding");

  holdTimer = setTimeout(() => {
    holdTimer = null;
    holdCompleted = true;
    holdBtn.classList.remove("is-holding");
    showGiftTicket(select.value);
  }, HOLD_DURATION_MS);
}

function cancelHold(showHint = false) {
  const holdBtn = document.getElementById("reveal-hold-btn");
  holdBtn.classList.remove("is-holding");

  if (holdTimer !== null) {
    clearTimeout(holdTimer);
    holdTimer = null;
    if (showHint && !holdCompleted) {
      showMessage("reveal-msg", "Podrž tlačítko krátce stisknuté, aby nedošlo k náhodnému odkrytí cizího losu.");
    }
  }
}

function fallbackCopyText(text) {
  const temp = document.createElement("textarea");
  temp.value = text;
  temp.setAttribute("readonly", "");
  temp.style.position = "fixed";
  temp.style.opacity = "0";
  document.body.appendChild(temp);
  temp.select();

  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (err) {
    ok = false;
  }
  document.body.removeChild(temp);
  return ok;
}

async function copyGiftMessage() {
  if (!state.draw || !activeRevealedGiver) return;
  const assignment = state.draw.assignments.find((a) => a.giver === activeRevealedGiver);
  if (!assignment) return;

  const message = `🎄 Tajný Ježíšek 2026 (Vánoční expres) – Jízdenka ${assignment.ticketCode}: Ahoj ${assignment.giver}, letos kupuješ vánoční dárek pro: ${assignment.receiver}. Nezapomeň, že je to tajné!`;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(message);
      showMessage("reveal-copy-msg", "Tajný vzkaz byl zkopírován do schránky.", "success");
      return;
    }
  } catch (err) {
    // Pokračuje na záložní kopírování pro file://
  }

  if (fallbackCopyText(message)) {
    showMessage("reveal-copy-msg", "Tajný vzkaz byl zkopírován do schránky.", "success");
  } else {
    showMessage("reveal-copy-msg", "Kopírování se nepodařilo – opiš si jméno ručně.");
  }
}

/* Inicializace */
document.getElementById("participant-form").addEventListener("submit", addParticipant);
document.getElementById("exclusion-form").addEventListener("submit", addExclusion);
document.getElementById("draw-run-btn").addEventListener("click", runDraw);
document.getElementById("draw-reset-btn").addEventListener("click", resetDraw);

const revealSelectEl = document.getElementById("reveal-select");
const revealHoldBtn = document.getElementById("reveal-hold-btn");

revealSelectEl.addEventListener("change", () => {
  revealHoldBtn.disabled = !revealSelectEl.value;
  hideMessage("reveal-msg");
});

revealHoldBtn.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 && e.pointerType === "mouse") return;
  startHold();
});
revealHoldBtn.addEventListener("pointerup", () => cancelHold(true));
revealHoldBtn.addEventListener("pointerleave", () => cancelHold(false));
revealHoldBtn.addEventListener("pointercancel", () => cancelHold(false));

revealHoldBtn.addEventListener("keydown", (e) => {
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    if (!e.repeat) startHold();
  }
});
revealHoldBtn.addEventListener("keyup", (e) => {
  if (e.key === " " || e.key === "Enter") {
    cancelHold(true);
  }
});
revealHoldBtn.addEventListener("blur", () => cancelHold(false));

document.getElementById("reveal-copy-btn").addEventListener("click", copyGiftMessage);
document.getElementById("reveal-hide-btn").addEventListener("click", () => hideRevealedCard(true));

initSnow();
initElvesAnimation();
updateCountdown();
setInterval(updateCountdown, 1000);
renderAll();
scheduleNextSkyShow();
scheduleNextGingerGuy();