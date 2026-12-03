/**
 * Ashveil's controller: canvas loop, camera, click-to-move input, combat
 * resolution, progression, zone travel, vendors, quest and save data.
 */

import { TILE, T, ZONE_DEFS, generateZone, markSeen, tileAt, pixelToTile, isWalkable, findPath } from './world.js?v=13decac731';
import { CLASSES, CLASS_BY_ID } from './skills.js?v=207db0422c';
import { createItem, aggregateStats, itemStats, makeShopStock, sellValue, RARITY, BASES } from './items.js?v=79f459c2da';
import {
  createPlayer,
  createMonster,
  createMinion,
  createLootDrop,
  updatePlayer,
  updateMonsters,
  updateProjectiles,
  updateSwings,
  updateTelegraphs,
  updateEffects,
  updateParticles,
  updateLoot,
  emitParticles,
  pickupLoot,
  usePotion,
  freeSpotNear,
} from './entities.js?v=7904d41609';
import { renderGame, renderTerrain, drawMinimap } from './render.js?v=de0b94dc81';
import { UI } from './ui.js?v=4a62cb3408';
import { audio } from './audio.js?v=256c47d420';
import { clamp, dist, RNG, angleTo } from './util.js?v=2f0a4b2956';
import { frameView, sameView } from './layout.js?v=b6a99fa5cc';

const SAVE_KEY = 'ashveil.save.v2';
const INVENTORY_SIZE = 40;

function starterWeapon(cls) {
  const baseId = cls.id === 'emberknight' ? 'weathered_blade' : cls.id === 'bonecaller' ? 'bone_wand' : 'hunting_bow';
  const rng = new RNG(`starter-${cls.id}`);
  return createItem(rng, 1, { rarity: 'common', slot: 'weapon', baseId });
}

export class Game {
  constructor() {
    this.canvas = document.querySelector('#game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = 0;
    this.viewH = 0;
    this.time = 0;
    this.animTime = 0;
    this.state = 'title';
    this.paused = false;
    this.transitioning = false;
    this.rng = new RNG(`ashveil-${Date.now()}`);
    this.zones = {};
    this.visited = new Set(['town']);
    this.zonesCleared = new Set();
    this.monsters = [];
    this.minions = [];
    this.projectiles = [];
    this.effects = [];
    this.particles = [];
    this.loot = [];
    this.texts = [];
    this.telegraphs = [];
    this.swings = [];
    this.charge = null;
    this.camera = { x: 0, y: 0 };
    this.camTarget = { x: 0, y: 0 };
    this.input = {
      x: 0,
      y: 0,
      worldX: 0,
      worldY: 0,
      mouseDown: false,
      keys: new Set(),
    };
    this.hover = { monster: null, loot: null, npc: null, exit: null, waypoint: null };
    this.hoverEntity = null;
    this.playerLightRadius = 430;
    this.shakeAmount = 0;
    this.ambientT = 0;
    this.moveHoldT = 0;
    this.pendingLoot = null;
    this.victoryTimer = 0;
    this.deathTimer = 0;
    this.boss = null;
    this.bossSeen = false;
    this.shopStock = [];
    this.shopStale = true;
    this.terrainCanvas = null;
    this.fogCanvas = document.createElement('canvas');
    this.lightCanvas = document.createElement('canvas');
    this.fogDirty = true;
    this.selectedSkill = 0;
    this.muted = false;
    this.selectedClass = 'emberknight';
    this.lastSaveT = 0;
    this.stats = { kills: 0, deaths: 0, itemsFound: 0, started: Date.now() };

    this.hero = null;
    this.cls = CLASS_BY_ID.get(this.selectedClass);
    this.player = createPlayer(this.hero || { level: 1 }, this.cls);

    this.ui = new UI(this);
    this.bindInput();
    this.resize();
    this.buildPreviewScene();
    window.addEventListener('resize', () => this.resize());
    // The frame can change size without the window doing so — a scrollbar
    // arriving, or the phone's play mode taking the screen — and a canvas left
    // at the old size gets clipped. Watch the frame itself.
    if (typeof ResizeObserver !== 'undefined') {
      this.frameObserver = new ResizeObserver(() => this.resize());
      this.frameObserver.observe(this.canvas.parentElement || this.canvas);
    }

    this.lastFrame = performance.now();
    requestAnimationFrame((now) => this.loop(now));
  }

  /* ------------------------------------------------------------------ */
  /* Scene setup                                                        */
  /* ------------------------------------------------------------------ */

  buildPreviewScene() {
    this.zone = generateZone('town', `preview-${Date.now()}`);
    this.player.x = 16 * TILE;
    this.player.y = 14 * TILE;
    this.player.facing = -0.5;
    this.camera.x = this.player.x - this.viewW / 2;
    this.camera.y = this.player.y - this.viewH / 2;
    this.terrainCanvas = renderTerrain(this.zone);
    this.fogCanvas.width = this.zone.w;
    this.fogCanvas.height = this.zone.h;
    this.markExplored();
    this.rebuildFog();
    this.spawnAmbient(4);
  }

  startNewGame(classId) {
    const cls = CLASS_BY_ID.get(classId) || CLASS_BY_ID.get('emberknight');
    this.cls = cls;
    this.selectedClass = cls.id;
    this.hero = {
      classId: cls.id,
      level: 1,
      xp: 0,
      xpNext: 70,
      hp: cls.stats.hp,
      maxHp: cls.stats.hp,
      mana: cls.stats.mana,
      maxMana: cls.stats.mana,
      gold: 35,
      potions: { health: 5, mana: 2 },
      inventory: [],
      equipped: { weapon: null, armor: null, helm: null, ring: null },
      skills: Object.fromEntries(cls.skills.map((skill) => [skill.id, 1])),
      skillPoints: 1,
      cooldowns: {},
      quest: { stage: 0, bossDead: false, kills: 0 },
      stats: aggregateStats({}),
      flatDamage: 0,
      playTime: 0,
      unlocked: ['town'],
      seenIntro: false,
    };
    const weapon = starterWeapon(cls);
    const armor = createItem(new RNG(`starter-armor-${cls.id}`), 1, {
      rarity: 'common',
      slot: 'armor',
      baseId: 'padded_vest',
    });
    this.hero.equipped.weapon = weapon;
    this.hero.equipped.armor = armor;
    this.stats = { kills: 0, deaths: 0, itemsFound: 0, started: Date.now() };
    this.player = createPlayer(this.hero, cls);
    this.recalcStats();
    this.hero.hp = this.hero.maxHp;
    this.hero.mana = this.hero.maxMana;
    this.visited = new Set(['town']);
    this.zonesCleared = new Set();
    this.seedBase = `ashveil-${Math.floor(Math.random() * 1e9).toString(36)}`;
    this.state = 'playing';
    this.paused = false;
    this.time = 0;
    audio.init();
    this.ui.setScene('playing');
    this.ui.syncHero();
    this.enterZone('town', 'default', { skipFade: true });
    this.ui.flashBig(cls.name);
    const byTouch = window.matchMedia?.('(hover: none), (pointer: coarse)').matches;
    this.ui.toast(
      byTouch
        ? 'Tap to move. Tap a foe to attack. Tap a skill to cast.'
        : 'Click to move. Click a foe to attack. Press 1–3 for skills.',
      '#d8c9a2',
    );
    this.save();
  }

  hasSave() {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  save() {
    if (!this.hero) return;
    try {
      const data = {
        hero: this.hero,
        zone: this.zone ? this.zone.id : 'town',
        visited: [...this.visited],
        stats: this.stats,
        seedBase: this.seedBase || 'ashveil',
        savedAt: Date.now(),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      this.lastSaveT = this.time;
    } catch {
      /* storage unavailable */
    }
  }

  loadSave() {
    let data;
    try {
      data = JSON.parse(localStorage.getItem(SAVE_KEY));
    } catch {
      data = null;
    }
    if (!data || !data.hero) {
      this.ui.toast('No chronicle found. Begin a new descent.', '#e8a45c');
      return;
    }
    this.hero = data.hero;
    this.cls = CLASS_BY_ID.get(this.hero.classId) || CLASS_BY_ID.get('emberknight');
    if (!this.hero.cooldowns) this.hero.cooldowns = {};
    if (!this.hero.unlocked) this.hero.unlocked = ['town'];
    for (const slot of ['weapon', 'armor', 'helm', 'ring']) {
      const item = this.hero.equipped[slot];
      if (item) item.stats = itemStats(item);
    }
    for (const item of this.hero.inventory) item.stats = itemStats(item);
    this.visited = new Set(data.visited || ['town']);
    this.seedBase = data.seedBase || 'ashveil';
    this.stats = data.stats || this.stats;
    this.player = createPlayer(this.hero, this.cls);
    this.recalcStats();
    this.state = 'playing';
    this.paused = false;
    this.time = 0;
    this.hero.cooldowns = {};
    audio.init();
    this.ui.setScene('playing');
    this.ui.syncHero();
    this.enterZone(data.zone || 'town', 'default', { skipFade: true });
    this.ui.flashBig('The chronicle continues');
    this.ui.toast(`Level ${this.hero.level} ${this.cls.name}`, this.cls.color);
  }

  deleteSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* noop */
    }
  }

  /* ------------------------------------------------------------------ */
  /* Derived stats & progression                                       */
  /* ------------------------------------------------------------------ */

  recalcStats() {
    const hero = this.hero;
    const cls = this.cls;
    const stats = aggregateStats(hero.equipped);
    hero.stats = stats;
    hero.maxHp = Math.round(cls.stats.hp + (hero.level - 1) * 15 + stats.maxHp);
    hero.maxMana = Math.round(cls.stats.mana + (hero.level - 1) * 6 + stats.maxMana);
    hero.armor = Math.round(stats.armor + (hero.level - 1) * 2);
    hero.resistFire = clamp((stats.resistFire || 0) + (stats.resistAll || 0), -100, 75);
    hero.resistShadow = clamp((stats.resistShadow || 0) + (stats.resistAll || 0), -100, 75);
    hero.crit = cls.stats.crit + (stats.crit || 0);
    hero.flatDamage = (hero.level - 1) * 1.4;
    hero.hp = Math.min(hero.hp, hero.maxHp);
    hero.mana = Math.min(hero.mana, hero.maxMana);
    if (this.ui) this.ui.syncHero();
  }

  gainXp(amount) {
    const hero = this.hero;
    hero.xp += amount;
    let leveled = false;
    while (hero.xp >= hero.xpNext) {
      hero.xp -= hero.xpNext;
      hero.level += 1;
      hero.xpNext = Math.round(70 * Math.pow(hero.level, 1.5));
      hero.skillPoints += 1;
      leveled = true;
      this.recalcStats();
      hero.hp = hero.maxHp;
      hero.mana = hero.maxMana;
      this.ui.flashBig('Level ' + hero.level, '#ffd98a');
      this.ui.toast('+1 skill point. Press K to spend it.', '#9ad8c0');
      audio.play('levelup');
      emitParticles(this, {
        x: this.player.x,
        y: this.player.y - 30,
        count: 28,
        color: '#ffd98a',
        type: 'spark',
        speed: 150,
        life: 1.2,
        gravity: -60,
      });
    }
    if (leveled) this.save();
  }

  allocateSkill(skillId) {
    const hero = this.hero;
    const skill = this.cls.skills.find((entry) => entry.id === skillId);
    if (!skill) return false;
    if (hero.skillPoints <= 0) {
      this.ui.toast('No skill points to spend.', '#e8a45c');
      audio.play('deny');
      return false;
    }
    if ((hero.skills[skillId] || 0) >= skill.maxRank) {
      this.ui.toast('That skill is already at its height.', '#e8a45c');
      return false;
    }
    hero.skills[skillId] = (hero.skills[skillId] || 0) + 1;
    hero.skillPoints -= 1;
    audio.play('uiOpen');
    this.ui.refreshPanels();
    this.save();
    return true;
  }

  useSkill(index) {
    if (this.state !== 'playing' || this.paused || this.transitioning) return;
    const skill = this.cls.skills[index];
    if (!skill) return;
    const hero = this.hero;
    const rank = hero.skills[skill.id] || 1;
    const ready = hero.cooldowns[skill.id] || 0;
    if (this.time < ready) {
      audio.play('deny');
      return;
    }
    if (hero.mana < skill.cost) {
      this.ui.toast('Not enough ether.', '#7fa8ff');
      audio.play('deny');
      return;
    }
    const aim = { x: this.input.worldX, y: this.input.worldY };
    if (dist(aim.x, aim.y, this.player.x, this.player.y) < 12) {
      aim.x = this.player.x + Math.cos(this.player.facing) * 90;
      aim.y = this.player.y + Math.sin(this.player.facing) * 90;
    }
    const result = skill.cast(this, rank, aim);
    if (result === false) return;
    hero.mana -= skill.cost;
    hero.cooldowns[skill.id] = this.time + skill.cooldown;
    this.player.castT = 1;
    this.player.facing = angleTo(this.player.x, this.player.y, aim.x, aim.y);
    this.selectedSkill = index;
    this.ui.syncHero();
  }

  healAtShrine() {
    const hero = this.hero;
    hero.hp = hero.maxHp;
    hero.mana = hero.maxMana;
    audio.play('potion');
    emitParticles(this, {
      x: this.player.x,
      y: this.player.y - 20,
      count: 26,
      color: '#9ad8c0',
      type: 'spark',
      speed: 90,
      life: 1.1,
      gravity: -40,
    });
    this.ui.toast('Sister Maren binds your wounds. The lamp burns a little brighter.', '#9ad8c0');
  }

  /* ------------------------------------------------------------------ */
  /* Zones                                                              */
  /* ------------------------------------------------------------------ */

  enterZone(id, spawnName = 'default', opts = {}) {
    if (this.transitioning && !opts.skipFade) return;
    const def = ZONE_DEFS[id];
    if (!def) return;
    this.transitioning = true;
    const apply = () => {
      const seed = `${this.seedBase || 'ashveil'}`;
      if (!this.zones[id]) this.zones[id] = generateZone(id, seed);
      const zone = this.zones[id];
      this.zone = zone;
      this.terrainCanvas = renderTerrain(zone);
      this.fogCanvas.width = zone.w;
      this.fogCanvas.height = zone.h;
      this.fogDirty = true;
      this.monsters = [];
      this.minions = [];
      this.projectiles = [];
      this.effects = [];
      this.particles = [];
      this.loot = [];
      this.texts = [];
      this.telegraphs = [];
      this.swings = [];
      this.charge = null;
      this.boss = null;
      this.bossSeen = false;
      this.pendingLoot = null;

      const spawn = zone.spawnPoints[spawnName] || zone.spawnPoints.default || zone.start;
      const safe = this.freeSpotFor(spawn.x, spawn.y) || zone.start;
      this.player.x = safe.x;
      this.player.y = safe.y;
      this.player.path = [];
      this.player.targetId = 0;
      this.player.dead = false;
      this.player.invulnUntil = this.time + 1.2;
      this.camTarget.x = this.player.x - this.viewW / 2;
      this.camTarget.y = this.player.y - this.viewH / 2;
      this.camera.x = this.camTarget.x;
      this.camera.y = this.camTarget.y;

      const swept = this.zonesCleared.has(id);
      if (def.kind !== 'town' && !swept) {
        for (const spawnPoint of zone.spawns) {
          const monster = createMonster(this, spawnPoint.type, spawnPoint.x, spawnPoint.y, {
            elite: spawnPoint.elite,
            level: zone.level,
          });
          this.monsters.push(monster);
        }
      }
      if (zone.boss && !swept) {
        // Marrow answers to the watch that walks in: never more than a level
        // above the hero, so skipping half the crypt cannot hand you an
        // unwinnable duel, and a thorough run still meets the full-strength king.
        const bossLevel = Math.max(3, Math.min(zone.level, this.hero.level + 1));
        this.boss = createMonster(this, zone.boss.type, zone.boss.x, zone.boss.y, { level: bossLevel });
        this.boss.name = zone.boss.name;
        this.monsters.push(this.boss);
        this.ui.showBoss(this.boss);
      } else {
        this.ui.hideBoss();
      }

      this.visited.add(id);
      if (!this.hero.unlocked.includes(id)) this.hero.unlocked.push(id);
      this.updateQuestOnEnter(id);
      markSeen(zone, this.player.x, this.player.y, 9);
      this.fogDirty = true;
      this.ui.setZone(zone);
      this.ui.syncHero();
      this.shopStale = true;
      audio.setAmbience(def.ambience || 'moor');
      this.transitioning = false;
      this.save();
      if (opts.skipFade) this.ui.fade(false);
      else this.ui.fade(false);
      if (id === 'ossuary') this.ui.flashBig('The Ossuary');
      if (id === 'choir') {
        this.ui.flashBig('The Choir Pit', '#c9a6ff');
        audio.play('boss');
      }
    };

    if (opts.skipFade) {
      apply();
    } else {
      this.ui.fade(true);
      setTimeout(apply, 280);
    }
  }

  freeSpotFor(x, y) {
    if (this.isFree(x, y)) return { x, y };
    for (let r = 1; r < 8; r += 1) {
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const nx = x + Math.cos(a) * r * 18;
        const ny = y + Math.sin(a) * r * 18;
        if (this.isFree(nx, ny)) return { x: nx, y: ny };
      }
    }
    return null;
  }

  isFree(x, y) {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (!isWalkable(this.zone, tx, ty)) return false;
    for (const prop of this.zone.props) {
      if (prop.solid && dist(prop.x, prop.y, x, y) < prop.radius + 12) return false;
    }
    return true;
  }

  updateQuestOnEnter(id) {
    const quest = this.hero.quest;
    if (id === 'moor' && quest.stage < 1) {
      quest.stage = 1;
      this.ui.toast('New task: find the crypt at the far side of the moor.', '#e8dcc0');
    }
    if (id === 'ossuary' && quest.stage < 2) {
      quest.stage = 2;
      this.ui.toast('New task: find the stair at the bottom of the Ossuary.', '#e8dcc0');
    }
    if (id === 'choir' && quest.stage < 3) {
      quest.stage = 3;
      this.ui.toast('The Choir is singing. Silence it.', '#c9a6ff');
    }
    this.ui.syncQuest();
  }

  questText() {
    const quest = this.hero ? this.hero.quest : { stage: 0 };
    switch (quest.stage) {
      case 0:
        return 'Speak with Sister Maren in Ashfall Gate.';
      case 1:
        return 'Cross the Bleakmoor. Find the crypt mouth at its far edge.';
      case 2:
        return 'Descend the Ossuary. The stair to the Choir Pit lies in its last chamber.';
      case 3:
        return 'Silence the Choir. Kill Marrow, the Kneeling King.';
      default:
        return 'The Choir is silent. The Ninth Watch is relieved.';
    }
  }

  travelTo(id) {
    if (!this.hero.unlocked.includes(id)) {
      this.ui.toast('You have not yet walked that road.', '#e8a45c');
      return false;
    }
    this.ui.closePanels();
    this.enterZone(id, 'default');
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Loop                                                               */
  /* ------------------------------------------------------------------ */

  resize() {
    // Measure the frame, never the canvas: the canvas is sized from these two
    // numbers, so measuring it would lock the view at its previous size — which
    // is exactly what a fullscreen switch or a window resize needs to escape.
    const holder = this.canvas.parentElement || this.canvas;
    const rect = holder.getBoundingClientRect();
    const next = frameView(
      holder.clientWidth || rect.width,
      holder.clientHeight || rect.height,
      window.devicePixelRatio || 1,
    );
    if (sameView(this.view, next)) return;
    this.view = next;
    this.viewW = next.viewW;
    this.viewH = next.viewH;
    this.dpr = next.dpr;
    this.canvas.width = Math.floor(this.viewW * this.dpr);
    this.canvas.height = Math.floor(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.fogDirty = true;
    this.ui?.resizeMinimap();
  }

  loop(now) {
    const dt = clamp((now - this.lastFrame) / 1000, 0, 0.05);
    this.lastFrame = now;
    this.animTime += dt;
    if (this.state === 'playing' && !this.paused && !this.transitioning) {
      this.time += dt;
      this.hero.playTime = (this.hero.playTime || 0) + dt;
      this.update(dt);
    } else if (this.state === 'title') {
      this.time += dt;
      this.updateTitle(dt);
    }
    renderGame(this, this.ctx);
    this.ui.update(dt);
    requestAnimationFrame((next) => this.loop(next));
  }

  updateTitle(dt) {
    if (!this.zone) return;
    const span = Math.max(0, this.zone.w * TILE - this.viewW);
    this.camera.x = clamp(this.camera.x + 8 * dt, 0, span);
    if (this.camera.x >= span - 1) this.camera.x = 0;
    this.camera.y = clamp(14 * TILE - this.viewH / 2, 0, Math.max(0, this.zone.h * TILE - this.viewH));
    this.ambientT -= dt;
    if (this.ambientT <= 0) {
      this.ambientT = 0.12;
      this.spawnAmbient(1);
    }
    updateParticles(this, dt);
    for (const text of this.texts) {
      text.life -= dt;
      text.y += text.vy * dt;
    }
    this.texts = this.texts.filter((text) => text.life > 0);
  }

  update(dt) {
    const hero = this.hero;
    const player = this.player;

    if (this.victoryTimer > 0) {
      this.victoryTimer -= dt;
      if (this.victoryTimer <= 0) {
        this.state = 'victory';
        this.paused = true;
        this.ui.setScene('victory');
        this.ui.showVictory();
        audio.play('victory');
      }
    }

    updatePlayer(this, dt);
    updateMonsters(this, dt);
    // A zone you have swept stays swept: waypointing back through it should not
    // respawn every corpse you already put down.
    if (this.zone.id !== 'town' && this.monsters.length && !this.zonesCleared.has(this.zone.id)) {
      if (!this.monsters.some((m) => !m.dead)) {
        this.zonesCleared.add(this.zone.id);
        this.save();
      }
    }
    updateProjectiles(this, dt);
    updateSwings(this, dt);
    updateTelegraphs(this, dt);
    updateEffects(this, dt);
    updateLoot(this, dt);
    updateParticles(this, dt);

    // Held-mouse movement.
    if (this.input.mouseDown && !player.targetId && !this.pendingLoot) {
      this.moveHoldT -= dt;
      if (this.moveHoldT <= 0) {
        this.moveHoldT = 0.18;
        this.pathToward(this.input.worldX, this.input.worldY);
      }
    }

    // Auto-pickup of the loot we clicked toward.
    if (this.pendingLoot) {
      if (this.pendingLoot.picked) {
        this.pendingLoot = null;
      } else if (dist(player.x, player.y, this.pendingLoot.x, this.pendingLoot.y) < 46) {
        pickupLoot(this, this.pendingLoot);
        this.pendingLoot = null;
      } else if (!player.path.length) {
        this.pathToward(this.pendingLoot.x, this.pendingLoot.y);
        if (!player.path.length) this.pendingLoot = null;
      }
    }

    // Text.
    for (let i = this.texts.length - 1; i >= 0; i -= 1) {
      const text = this.texts[i];
      text.life -= dt;
      text.y += text.vy * dt;
      if (text.life <= 0) this.texts.splice(i, 1);
    }

    // Loot cleanup.
    for (let i = this.loot.length - 1; i >= 0; i -= 1) {
      if (this.loot[i].picked) this.loot.splice(i, 1);
    }

    // Camera.
    const targetX = clamp(player.x - this.viewW / 2, 0, Math.max(0, this.zone.w * TILE - this.viewW));
    const targetY = clamp(player.y - this.viewH / 2, 0, Math.max(0, this.zone.h * TILE - this.viewH));
    this.camera.x += (targetX - this.camera.x) * Math.min(1, dt * 7);
    this.camera.y += (targetY - this.camera.y) * Math.min(1, dt * 7);
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 34);

    this.input.worldX = this.camera.x + this.input.x;
    this.input.worldY = this.camera.y + this.input.y;
    this.player.aimAngle = angleTo(player.x, player.y, this.input.worldX, this.input.worldY);

    this.updateHover();
    this.updateAmbient(dt);
    this.markExplored();
    if (this.fogDirty) this.rebuildFog();
    this.ui.updateHud();

    hero.mana = clamp(hero.mana, 0, hero.maxMana);
    hero.hp = clamp(hero.hp, 0, hero.maxHp);

    if (this.time - this.lastSaveT > 20) this.save();

    // Stair triggers.
    const { tx, ty } = pixelToTile(player.x, player.y);
    const tile = tileAt(this.zone, tx, ty);
    if (tile === T.STAIR_DOWN || tile === T.STAIR_UP) {
      this.stairT = (this.stairT || 0) + dt;
      if (this.stairT > 0.7) {
        this.stairT = 0;
        const exit = this.zone.exits.find(
          (entry) => Math.floor(entry.x / TILE) === tx && Math.floor(entry.y / TILE) === ty,
        );
        if (exit) this.enterZone(exit.to, exit.spawn);
      }
    } else {
      this.stairT = 0;
    }
  }

  updateAmbient(dt) {
    this.ambientT -= dt;
    if (this.ambientT > 0) return;
    this.ambientT = this.zone.kind === 'outdoor' ? 0.1 : 0.18;
    this.spawnAmbient(1);
  }

  spawnAmbient(count) {
    const kind = this.zone.kind;
    for (let i = 0; i < count; i += 1) {
      if (this.particles.length > 380) return;
      const x = this.camera.x + this.rng.range(-40, this.viewW + 40);
      const y = this.camera.y + this.rng.range(-40, this.viewH + 40);
      let color = '#a8a394';
      let type = 'ash';
      let vy = 22;
      let vx = this.rng.range(-16, 16);
      let life = this.rng.range(2.4, 5);
      let size = this.rng.range(1, 2.6);
      if (kind === 'dungeon') {
        color = '#c8b58e';
        type = 'dust';
        vy = this.rng.range(-8, 6);
        vx = this.rng.range(-6, 6);
        life = this.rng.range(3, 6);
        size = this.rng.range(0.8, 1.8);
      } else if (kind === 'arena') {
        color = '#c9a6ff';
        type = 'soul';
        vy = -18;
        vx = this.rng.range(-8, 8);
        life = this.rng.range(2, 4);
      } else if (kind === 'town') {
        color = '#ffbf82';
        type = 'ember';
        vy = -14;
        vx = this.rng.range(-10, 10);
        life = this.rng.range(1.6, 3.2);
      } else {
        color = '#b9c4b0';
        type = 'ash';
      }
      this.particles.push({
        x,
        y,
        vx,
        vy,
        life,
        maxLife: life,
        color,
        type,
        size,
        gravity: kind === 'outdoor' ? 6 : 0,
        drag: 0.2,
        rot: this.rng.range(0, Math.PI * 2),
        spin: this.rng.range(-1, 1),
      });
    }
  }

  rebuildFog() {
    const zone = this.zone;
    const ctx = this.fogCanvas.getContext('2d');
    ctx.clearRect(0, 0, zone.w, zone.h);
    for (let y = 0; y < zone.h; y += 1) {
      for (let x = 0; x < zone.w; x += 1) {
        const seen = zone.seen[y * zone.w + x];
        if (seen) {
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
        } else {
          ctx.fillStyle = 'rgba(0,0,0,1)';
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    this.fogDirty = false;
  }

  markExplored() {
    if (markSeen(this.zone, this.player.x, this.player.y, 9)) this.fogDirty = true;
  }

  /* ------------------------------------------------------------------ */
  /* Input                                                              */
  /* ------------------------------------------------------------------ */

  bindInput() {
    const canvas = this.canvas;
    const setPointer = (event) => {
      const rect = canvas.getBoundingClientRect();
      this.input.x = event.clientX - rect.left;
      this.input.y = event.clientY - rect.top;
      this.input.worldX = this.camera.x + this.input.x;
      this.input.worldY = this.camera.y + this.input.y;
    };

    canvas.addEventListener('pointermove', (event) => setPointer(event));
    canvas.addEventListener('pointerdown', (event) => {
      if (this.state !== 'playing' || this.paused || this.transitioning) return;
      audio.init();
      setPointer(event);
      if (event.button === 2) {
        this.useSkill(this.selectedSkill);
        return;
      }
      if (event.button !== 0) return;
      this.input.mouseDown = true;
      this.onCanvasClick();
    });
    window.addEventListener('pointerup', () => {
      this.input.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('pointerleave', () => {
      this.input.mouseDown = false;
    });

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      const key = event.key.toLowerCase();
      if (key === 'escape') {
        if (this.ui.isPanelOpen()) this.ui.closePanels();
        else this.ui.togglePause();
        return;
      }
      if (this.state !== 'playing' || this.paused) {
        if (key === 'i' || key === 'k' || key === 'j') this.ui.closePanels();
        return;
      }
      if (key === '1') this.useSkill(0);
      else if (key === '2') this.useSkill(1);
      else if (key === '3') this.useSkill(2);
      else if (key === 'q') this.drink('health');
      else if (key === 'e') this.drink('mana');
      else if (key === 'i') this.ui.togglePanel('inventory');
      else if (key === 'k' || key === 'c') this.ui.togglePanel('skills');
      else if (key === 'j') this.ui.togglePanel('quest');
      else if (key === 'h') this.ui.togglePanel('help');
      else if (key === 'm') this.openTravel();
      else if (key === ' ') {
        event.preventDefault();
        this.ui.togglePause();
      }
    });
  }

  drink(kind) {
    if (this.state !== 'playing' || this.paused || this.transitioning) return;
    usePotion(this, kind);
    this.ui.syncHero();
  }

  onCanvasClick() {
    const { worldX, worldY } = this.input;
    // Loot first: it is small and precious.
    const drop = this.findLootAt(worldX, worldY);
    if (drop) {
      if (dist(this.player.x, this.player.y, drop.x, drop.y) < 70) {
        pickupLoot(this, drop);
      } else {
        this.pendingLoot = drop;
        this.pathToward(drop.x, drop.y);
      }
      return;
    }
    const npc = this.findNpcAt(worldX, worldY);
    if (npc) {
      this.interactNpc(npc);
      return;
    }
    const exit = this.findExitAt(worldX, worldY);
    if (exit) {
      // A gate is a doorway, not a teleport: walk to it before it takes you.
      if (dist(this.player.x, this.player.y, exit.x, exit.y) > 90) {
        this.pathToward(exit.x, exit.y);
        return;
      }
      this.enterZone(exit.to, exit.spawn);
      return;
    }
    const waypoint = this.findWaypointAt(worldX, worldY);
    if (waypoint) {
      if (dist(this.player.x, this.player.y, waypoint.x, waypoint.y) > 90) {
        this.pathToward(waypoint.x, waypoint.y);
        return;
      }
      this.ui.openTravel();
      return;
    }
    const monster = this.findMonsterAt(worldX, worldY);
    if (monster) {
      this.player.targetId = monster.id;
      this.player.path = [];
      this.pendingLoot = null;
      this.ui.setHoverTarget(monster);
      return;
    }
    this.player.targetId = 0;
    this.ui.setHoverTarget(null);
    this.pathToward(worldX, worldY);
  }

  pathToward(x, y) {
    const path = findPath(this.zone, this.player.x, this.player.y, x, y);
    if (path) {
      this.player.path = path;
      return;
    }
    // Clicked into a wall or a solid prop: walk as close as the floor allows
    // instead of standing still, which used to look like a softlock.
    for (let radius = TILE; radius <= TILE * 4; radius += TILE / 2) {
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const near = findPath(this.zone, this.player.x, this.player.y, x + Math.cos(a) * radius, y + Math.sin(a) * radius);
        if (near) {
          this.player.path = near;
          return;
        }
      }
    }
    this.player.path = [];
  }

  findMonsterAt(x, y) {
    let best = null;
    let bestD = 46;
    for (const monster of this.monsters) {
      if (monster.dead) continue;
      const d = dist(x, y, monster.x, monster.y - monster.height * 0.5);
      const d2 = dist(x, y, monster.x, monster.y);
      const pick = Math.min(d, d2);
      if (pick < bestD + monster.radius) {
        best = monster;
        bestD = pick;
      }
    }
    return best;
  }

  findLootAt(x, y) {
    let best = null;
    let bestD = 34;
    for (const drop of this.loot) {
      const d = dist(x, y, drop.x, drop.y - 14);
      if (d < bestD) {
        best = drop;
        bestD = d;
      }
    }
    return best;
  }

  findNpcAt(x, y) {
    for (const npc of this.zone.npcs) {
      if (dist(x, y, npc.x, npc.y - 30) < 48) return npc;
    }
    return null;
  }

  findExitAt(x, y) {
    for (const exit of this.zone.exits) {
      if (dist(x, y, exit.x, exit.y - 20) < 56) return exit;
    }
    return null;
  }

  findWaypointAt(x, y) {
    for (const prop of this.zone.props) {
      if (prop.type === 'waypoint' && dist(x, y, prop.x, prop.y - 30) < 60) return prop;
    }
    return null;
  }

  updateHover() {
    const { worldX, worldY } = this.input;
    this.hover.loot = this.findLootAt(worldX, worldY);
    this.hover.npc = this.hover.loot ? null : this.findNpcAt(worldX, worldY);
    this.hover.exit = this.hover.npc ? null : this.findExitAt(worldX, worldY);
    this.hover.waypoint = this.hover.exit ? null : this.findWaypointAt(worldX, worldY);
    this.hover.monster = this.findMonsterAt(worldX, worldY);
    const interactive =
      Boolean(this.hover.loot) ||
      Boolean(this.hover.npc) ||
      Boolean(this.hover.exit) ||
      Boolean(this.hover.waypoint) ||
      Boolean(this.hover.monster);
    this.canvas.style.cursor = interactive ? 'pointer' : 'crosshair';
  }

  interactNpc(npc) {
    if (dist(this.player.x, this.player.y, npc.x, npc.y) > 150) {
      this.pathToward(npc.x, npc.y);
      this.ui.toast(`${npc.name} is too far to hear you.`, '#d8c9a2');
      return;
    }
    if (npc.role === 'healer') {
      if (this.hero.quest.stage === 0) {
        this.hero.quest.stage = 1;
        this.hero.seenIntro = true;
        this.ui.syncQuest();
      }
      this.ui.openDialog(npc);
    } else {
      this.ui.openShop(npc);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Combat                                                             */
  /* ------------------------------------------------------------------ */

  addText(x, y, text, color = '#f0e6d2', size = 14, bold = false) {
    this.texts.push({ x, y, text, color, size, bold, life: 0.95, maxLife: 0.95, vy: -46 });
  }

  shake(amount) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  flash(text, color = '#e2d6b8') {
    this.ui.toast(text, color);
  }

  cameraKick(amount) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  dealDamage(monster, amount, type = 'physical', opts = {}) {
    if (!monster || monster.dead) return 0;
    const resist = monster.resist[type] || 0;
    let total = amount * (1 - clamp(resist, -100, 90) / 100);
    if (monster.vulnUntil > this.time) total *= 1.25;
    let crit = false;
    if (!opts.dot && Math.random() * 100 < this.hero.crit) {
      crit = true;
      total *= 1.85;
    }
    total = Math.max(1, total);

    if (opts.fire) {
      const fire = opts.fire * (1 - clamp(monster.resist.fire || 0, -100, 90) / 100);
      total += Math.max(0, fire);
    }
    if (opts.shadow) {
      const shadow = opts.shadow * (1 - clamp(monster.resist.shadow || 0, -100, 90) / 100);
      total += Math.max(0, shadow);
    }

    monster.hp -= total;
    monster.hurtT = 1;
    if (opts.knock) {
      const a = angleTo(this.player.x, this.player.y, monster.x, monster.y);
      const kx = monster.x + Math.cos(a) * opts.knock * 0.16;
      const ky = monster.y + Math.sin(a) * opts.knock * 0.16;
      if (isWalkable(this.zone, Math.floor(kx / TILE), Math.floor(ky / TILE))) {
        monster.x = kx;
        monster.y = ky;
      }
    }
    if (opts.stun) monster.stunUntil = Math.max(monster.stunUntil, this.time + opts.stun);
    if (opts.poison) {
      monster.poison = { dps: opts.poison, until: this.time + (opts.poisonDuration || 4) };
    }

    if (!opts.silent) {
      const color = type === 'fire' ? '#ff9a5a' : type === 'shadow' ? '#c39bff' : '#f4ead6';
      this.addText(
        monster.x + this.rng.range(-8, 8),
        monster.y - monster.height * 0.8,
        `${crit ? '✦ ' : ''}${Math.round(total)}`,
        crit ? '#ffe066' : color,
        crit ? 20 : 15,
        crit,
      );
      if (this.rng.chance(0.7)) {
        const pan = clamp((monster.x - this.player.x) / 500, -0.9, 0.9);
        audio.playAt(crit ? 'crit' : 'hit', dist(monster.x, monster.y, this.player.x, this.player.y), pan);
      }
      emitParticles(this, {
        x: monster.x,
        y: monster.y - monster.height * 0.5,
        count: crit ? 12 : 6,
        color: type === 'fire' ? '#ff9a4a' : type === 'shadow' ? '#b98bff' : '#b8473f',
        type: type === 'physical' ? 'blood' : 'spark',
        speed: 150,
        life: 0.5,
        gravity: 260,
      });
    }

    if (opts.leech) {
      const heal = total * (opts.leech / 100);
      if (heal > 0.5 && this.hero.hp < this.hero.maxHp) {
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + heal);
      }
    }
    if (monster.leech && this.time > (monster._leechAt || 0)) {
      monster._leechAt = this.time + 0.6;
      monster.hp = Math.min(monster.maxHp, monster.hp + total * monster.leech);
    }

    if (monster.hp <= 0) {
      monster.dead = true;
      monster.deathT = 0;
      this.onMonsterKilled(monster);
    }
    return total;
  }

  damagePlayer(amount, type = 'physical') {
    const player = this.player;
    if (player.dead || this.time < player.invulnUntil) return 0;
    let total = amount;
    if (type === 'physical') {
      const mitigation = clamp(this.hero.armor / (this.hero.armor + 150), 0, 0.7);
      total *= 1 - mitigation;
    } else if (type === 'fire') {
      total *= 1 - clamp(this.hero.resistFire / 100, -1, 0.75);
    } else if (type === 'shadow') {
      total *= 1 - clamp(this.hero.resistShadow / 100, -1, 0.75);
    }
    total = Math.max(1, total);
    this.hero.hp -= total;
    player.hurtT = 1;
    this.shake(5);
    audio.play('hurt');
    this.addText(player.x, player.y - 64, `-${Math.round(total)}`, '#ff6b5a', 16, true);
    emitParticles(this, {
      x: player.x,
      y: player.y - 32,
      count: 8,
      color: '#b8473f',
      type: 'blood',
      speed: 110,
      life: 0.5,
      gravity: 260,
    });
    if (this.hero.hp <= 0) {
      this.hero.hp = 0;
      player.dead = true;
      this.onPlayerDeath();
    }
    return total;
  }

  onMonsterKilled(monster) {
    if (monster.rewarded) return;
    monster.rewarded = true;
    this.stats.kills += 1;
    this.hero.quest.kills = (this.hero.quest.kills || 0) + 1;
    emitParticles(this, {
      x: monster.x,
      y: monster.y - monster.height * 0.5,
      count: monster.kind === 'boss' ? 46 : 12,
      color: monster.kind === 'boss' ? '#c07bff' : '#b8473f',
      type: 'blood',
      speed: 160,
      life: 0.8,
      gravity: 240,
    });
    this.zone.decals.push({
      x: monster.x,
      y: monster.y,
      type: 'blood',
      scale: monster.kind === 'boss' ? 2.4 : 1.1,
      rot: this.rng.range(0, Math.PI * 2),
      alpha: 0.55,
    });
    if (monster.team === 'enemy') {
      this.gainXp(monster.xp || 10);
      this.rollLoot(monster);
      audio.play('death');
    }

    if (monster.kind === 'boss') {
      this.hero.quest.bossDead = true;
      this.hero.quest.stage = 4;
      this.ui.hideBoss();
      this.ui.flashBig('The Choir falls silent', '#c9a6ff');
      this.ui.toast('Marrow is unmade. Take what he guarded.', '#ffd98a');
      this.victoryTimer = 2.6;
      this.ui.syncQuest();
      this.save();
    }
    this.ui.setHoverTarget(null);
  }

  rollLoot(monster) {
    const level = this.zone.level || 1;
    const isBoss = monster.kind === 'boss';
    const isElite = monster.elite;
    const x = monster.x;
    const y = monster.y;
    const goldChance = isBoss ? 1 : isElite ? 0.95 : 0.62;
    if (this.rng.chance(goldChance)) {
      const amount = Math.round(
        this.rng.range(2, 7) * level * (isBoss ? 9 : isElite ? 2.6 : 1),
      );
      this.loot.push(createLootDrop(x + this.rng.range(-10, 10), y + this.rng.range(-6, 6), { gold: amount }));
    }
    if (isBoss) {
      for (let i = 0; i < 2; i += 1) {
        const item = createItem(this.rng, level + 2, {});
        this.spawnItemDrop(x + this.rng.range(-26, 26), y + this.rng.range(-14, 14), item);
      }
      const unique = createItem(this.rng, level + 3, { rarity: 'unique' });
      this.spawnItemDrop(x, y + 12, unique);
      this.hero.potions.health += 2;
      return;
    }
    if (this.rng.chance(isElite ? 0.9 : 0.3)) {
      const item = createItem(this.rng, level, {});
      this.spawnItemDrop(x, y, item);
      this.stats.itemsFound += 1;
    }
    if (this.rng.chance(isElite ? 0.6 : 0.32)) {
      this.loot.push(
        createLootDrop(x + this.rng.range(-12, 12), y + this.rng.range(-8, 8), {
          potion: this.rng.chance(0.65) ? 'health' : 'mana',
        }),
      );
    }
  }

  spawnItemDrop(x, y, item) {
    this.loot.push(createLootDrop(x, y, { item }));
    const color = RARITY[item.rarity].color;
    if (item.rarity === 'unique' || item.rarity === 'rare') {
      emitParticles(this, { x, y: y - 10, count: 14, color, type: 'spark', speed: 70, life: 0.8, gravity: -50 });
      audio.play('loot');
    }
  }

  areaDamage(x, y, radius, min, max, opts = {}) {
    for (const monster of this.monsters) {
      if (monster.dead) continue;
      if (dist(x, y, monster.x, monster.y) > radius + monster.radius) continue;
      this.dealDamage(monster, this.rng.range(min, max), opts.type || 'physical', {
        stun: opts.stun,
        knock: opts.knock,
        poison: opts.poison,
        poisonDuration: opts.poisonDuration,
      });
    }
  }

  areaDamagePlayer(x, y, radius, min, max, type = 'physical') {
    if (this.player.dead) return;
    if (dist(x, y, this.player.x, this.player.y) > radius + this.player.radius) return;
    this.damagePlayer(this.rng.range(min, max), type);
  }

  spawnProjectile(opts) {
    this.projectiles.push({
      x: opts.x,
      y: opts.y,
      angle: opts.angle,
      speed: opts.speed,
      damage: opts.damage,
      type: opts.type || 'physical',
      radius: opts.radius || 6,
      color: opts.color || '#ffffff',
      sprite: opts.sprite || 'bolt',
      team: opts.team || 'player',
      pierce: opts.pierce || 0,
      life: opts.life || 1,
      fire: opts.fire || 0,
      shadow: opts.shadow || 0,
      leech: opts.leech || 0,
      hit: new Set(),
    });
  }

  summonMinion(opts) {
    const minion = createMinion(this, opts);
    this.minions.push(minion);
    return minion;
  }

  freeSpotNear(x, y, radius) {
    return freeSpotNear(this, x, y, radius);
  }

  /* ------------------------------------------------------------------ */
  /* Inventory & vendors                                                */
  /* ------------------------------------------------------------------ */

  addItem(item) {
    if (this.hero.inventory.length >= INVENTORY_SIZE) return false;
    const emptySlot = ['weapon', 'armor', 'helm', 'ring'].find((slot) => !this.hero.equipped[slot]);
    if (emptySlot === item.slot) {
      this.hero.equipped[emptySlot] = item;
      this.recalcStats();
      this.ui.toast(`${item.name} equipped.`, RARITY[item.rarity].color);
    } else {
      this.hero.inventory.push(item);
      this.ui.toast(`Picked up ${item.name}`, RARITY[item.rarity].color);
    }
    this.stats.itemsFound += 1;
    this.ui.refreshPanels();
    this.save();
    return true;
  }

  equipItem(uid) {
    const index = this.hero.inventory.findIndex((item) => item.uid === uid);
    if (index < 0) return;
    const item = this.hero.inventory[index];
    const previous = this.hero.equipped[item.slot];
    this.hero.equipped[item.slot] = item;
    this.hero.inventory.splice(index, 1);
    if (previous) this.hero.inventory.push(previous);
    this.recalcStats();
    audio.play('ui');
    this.ui.refreshPanels();
    this.save();
  }

  unequip(slot) {
    const item = this.hero.equipped[slot];
    if (!item) return;
    if (this.hero.inventory.length >= INVENTORY_SIZE) {
      this.ui.toast('Your pack is full.', '#e8a45c');
      return;
    }
    this.hero.equipped[slot] = null;
    this.hero.inventory.push(item);
    this.recalcStats();
    this.ui.refreshPanels();
    this.save();
  }

  sellItem(uid) {
    const index = this.hero.inventory.findIndex((item) => item.uid === uid);
    if (index < 0) return;
    const item = this.hero.inventory[index];
    this.hero.gold += item.value;
    this.hero.inventory.splice(index, 1);
    audio.play('gold');
    this.ui.toast(`Sold ${item.name} for ${item.value} gold.`, '#f0cf6a');
    this.ui.refreshPanels();
    this.save();
  }

  sellEquipped(slot) {
    const item = this.hero.equipped[slot];
    if (!item) return;
    this.hero.gold += item.value;
    this.hero.equipped[slot] = null;
    this.recalcStats();
    audio.play('gold');
    this.ui.toast(`Sold ${item.name} for ${item.value} gold.`, '#f0cf6a');
    this.ui.refreshPanels();
    this.save();
  }

  buyItem(uid) {
    const index = this.shopStock.findIndex((item) => item.uid === uid);
    if (index < 0) return;
    const item = this.shopStock[index];
    if (this.hero.gold < item.value) {
      this.ui.toast('Not enough gold.', '#e8a45c');
      audio.play('deny');
      return;
    }
    this.hero.gold -= item.value;
    this.shopStock.splice(index, 1);
    audio.play('gold');
    this.addItem(item);
    this.ui.refreshPanels();
    this.save();
  }

  buyPotion(kind) {
    const price = kind === 'health' ? 26 : 30;
    if (this.hero.gold < price) {
      this.ui.toast('Not enough gold.', '#e8a45c');
      audio.play('deny');
      return;
    }
    this.hero.gold -= price;
    this.hero.potions[kind] += 1;
    audio.play('potion');
    this.ui.refreshPanels();
    this.save();
  }

  refreshShop() {
    if (this.shopStale || !this.shopStock.length) {
      this.shopStock = makeShopStock(this.hero.level + (this.zone.level || 1) - 1, `${Date.now()}-${this.zone.id}`);
      this.shopStale = false;
    }
    return this.shopStock;
  }

  /* ------------------------------------------------------------------ */
  /* Death & endings                                                    */
  /* ------------------------------------------------------------------ */

  onPlayerDeath() {
    if (this.state !== 'playing') return;
    this.stats.deaths += 1;
    this.hero.hp = 0;
    this.player.dead = true;
    this.state = 'dead';
    this.paused = true;
    this.shake(16);
    audio.play('death');
    audio.stopAmbience();
    emitParticles(this, {
      x: this.player.x,
      y: this.player.y - 30,
      count: 30,
      color: '#b8473f',
      type: 'blood',
      speed: 160,
      life: 1.2,
      gravity: 220,
    });
    this.ui.setScene('dead');
    this.ui.showDeath();
  }

  respawn() {
    const penalty = Math.floor(this.hero.gold * 0.1);
    this.hero.gold -= penalty;
    this.hero.hp = Math.round(this.hero.maxHp * 0.6);
    this.hero.mana = Math.round(this.hero.maxMana * 0.6);
    this.player.dead = false;
    this.player.invulnUntil = this.time + 2;
    this.state = 'playing';
    this.paused = false;
    this.ui.setScene('playing');
    this.ui.hideDeath();
    this.ui.toast(penalty ? `You wake at the gate, ${penalty} gold lighter.` : 'You wake at the gate.', '#e8a45c');
    this.enterZone('town', 'default', { skipFade: true });
    this.save();
  }

  returnToTown() {
    this.state = 'playing';
    this.paused = false;
    this.victoryTimer = 0;
    this.ui.setScene('playing');
    this.ui.hideVictory();
    this.enterZone('town', 'default', { skipFade: true });
    this.save();
  }

  toggleMute() {
    this.muted = !this.muted;
    audio.setMuted(this.muted);
    this.ui.updateMute(this.muted);
    return this.muted;
  }

  openTravel() {
    this.ui.openTravel();
  }

  minimap() {
    return drawMinimap;
  }
}

export { CLASSES };
