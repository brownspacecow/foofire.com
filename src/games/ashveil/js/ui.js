/** The hand-drawn interface: orbs, belt, pack, skills, vendors and scenes. */

import { CLASSES } from './skills.js?v=207db0422c';
import { ICONS, RARITY, SLOT_LABELS, describeItem, dps, scoreItem } from './items.js?v=79f459c2da';
import { ZONE_DEFS } from './world.js?v=13decac731';
import { audio } from './audio.js?v=256c47d420';
import { clamp, escapeHtml } from './util.js?v=2f0a4b2956';

const CRESTS = {
  shield: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5 55 13v20c0 14-11 22-23 27C20 55 9 47 9 33V13L32 5Z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M32 13v36M19 26h26" stroke="currentColor" stroke-width="1.4" opacity=".7"/><path d="M32 20c5 4 8 8 8 13 0 4-3 8-8 11-5-3-8-7-8-11 0-5 3-9 8-13Z" fill="currentColor" opacity=".18"/></svg>`,
  skull: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 7c-12 0-20 8-20 19 0 7 3 11 7 14v9h26v-9c4-3 7-7 7-14C52 15 44 7 32 7Z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="24" cy="27" r="4.4" fill="currentColor"/><circle cx="40" cy="27" r="4.4" fill="currentColor"/><path d="M29 40h6l-3-6-3 6ZM23 49v6M32 49v7M41 49v6" stroke="currentColor" stroke-width="1.8"/></svg>`,
  bow: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 56C9 41 12 21 33 8c-7 12-6 25 4 37" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M18 56 54 12" stroke="currentColor" stroke-width="1.4"/><path d="m54 12-8 1 3 7 5-8Z" fill="currentColor"/><circle cx="34" cy="32" r="10" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".55"/></svg>`,
};

const SKILL_HINT = {
  emberknight: 'Steel, fire and the oath that keeps them together.',
  bonecaller: 'The dead keep excellent records. Use them.',
  gloomrunner: 'One arrow is an argument. Five is a verdict.',
};

export class UI {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.el = {
      root: document.querySelector('#ashveil'),
      hpFill: document.querySelector('#hp-fill'),
      hpText: document.querySelector('#hp-text'),
      manaFill: document.querySelector('#mana-fill'),
      manaText: document.querySelector('#mana-text'),
      levelBadge: document.querySelector('#level-badge'),
      xpFill: document.querySelector('#xp-fill'),
      gold: document.querySelector('#gold-amount'),
      zoneName: document.querySelector('#zone-name'),
      zoneSub: document.querySelector('#zone-sub'),
      questLine: document.querySelector('#quest-line'),
      toasts: document.querySelector('#toasts'),
      flash: document.querySelector('#flash'),
      bossBar: document.querySelector('#boss-bar'),
      bossName: document.querySelector('#boss-name'),
      bossFill: document.querySelector('#boss-fill'),
      targetCard: document.querySelector('#target-card'),
      targetName: document.querySelector('#target-name'),
      targetFill: document.querySelector('#target-fill'),
      targetMeta: document.querySelector('#target-meta'),
      skillBar: document.querySelector('#skill-bar'),
      potionHealth: document.querySelector('#potion-health-count'),
      potionMana: document.querySelector('#potion-mana-count'),
      minimap: document.querySelector('#minimap'),
      fade: document.querySelector('#fade'),
      sceneTitle: document.querySelector('#scene-title'),
      sceneDead: document.querySelector('#scene-dead'),
      sceneVictory: document.querySelector('#scene-victory'),
      hud: document.querySelector('#hud'),
      tooltip: document.querySelector('#tooltip'),
      fullscreen: document.querySelector('#btn-fullscreen'),
      classList: document.querySelector('#class-list'),
      titleContinue: document.querySelector('#title-continue'),
      titleBegin: document.querySelector('#title-begin'),
      deathBody: document.querySelector('#death-body'),
      victoryBody: document.querySelector('#victory-body'),
      travelList: document.querySelector('#travel-list'),
      shopBody: document.querySelector('#shop-body'),
      dialogBody: document.querySelector('#dialog-body'),
      panels: {
        inventory: document.querySelector('#panel-inventory'),
        skills: document.querySelector('#panel-skills'),
        quest: document.querySelector('#panel-quest'),
        help: document.querySelector('#panel-help'),
        travel: document.querySelector('#panel-travel'),
        shop: document.querySelector('#panel-shop'),
        dialog: document.querySelector('#panel-dialog'),
        pause: document.querySelector('#panel-pause'),
      },
      panelBodies: {
        inventory: document.querySelector('#inventory-body'),
        skills: document.querySelector('#skills-body'),
        quest: document.querySelector('#quest-body'),
        help: document.querySelector('#help-body'),
        travel: document.querySelector('#travel-list'),
        shop: document.querySelector('#shop-body'),
        dialog: document.querySelector('#dialog-body'),
        pause: document.querySelector('#pause-body'),
      },
    };
    this.minimapCtx = this.el.minimap.getContext('2d');
    this.minimapT = 0;
    this.flashT = 0;
    this.selectedClass = 'emberknight';
    this.hoverMonster = null;
    this.suppressClick = false;
    this.tipPinned = false;
    this.buildClassCards();
    this.buildSkillBar();
    this.bind();
    this.resizeMinimap();
    this.setScene('title');
  }

  /* ------------------------------------------------------------------ */
  /* Scenes                                                             */
  /* ------------------------------------------------------------------ */

  setScene(name) {
    const scenes = { title: this.el.sceneTitle, dead: this.el.sceneDead, victory: this.el.sceneVictory };
    for (const [key, node] of Object.entries(scenes)) {
      node.hidden = key !== name;
    }
    this.el.hud.hidden = name !== 'playing';
    const frame = this.game.canvas.parentElement;
    // A run keeps the full-height frame through death and victory, so those
    // cards do not collapse the playfield out from under the player.
    frame?.classList.toggle('is-playing', name !== 'title');
    if (name === 'title') this.el.titleContinue.hidden = !this.game.hasSave();
  }

  buildClassCards() {
    this.el.classList.replaceChildren(
      ...CLASSES.map((cls) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'class-card';
        card.dataset.classId = cls.id;
        card.style.setProperty('--class-color', cls.color);
        card.innerHTML = `
          <span class="class-crest">${CRESTS[cls.crest] || CRESTS.shield}</span>
          <span class="class-name">${escapeHtml(cls.name)}</span>
          <span class="class-epithet">${escapeHtml(cls.epithet)}</span>
          <span class="class-blurb">${escapeHtml(cls.blurb)}</span>
          <span class="class-stats">
            <span><b>${cls.stats.hp}</b> life</span>
            <span><b>${cls.stats.mana}</b> ether</span>
            <span><b>${cls.attack.kind === 'melee' ? 'Melee' : 'Ranged'}</b></span>
          </span>
          <span class="class-hint">${escapeHtml(SKILL_HINT[cls.id] || '')}</span>
        `;
        card.addEventListener('click', () => {
          audio.init();
          audio.play('ui');
          this.selectClass(cls.id);
        });
        return card;
      }),
    );
    this.selectClass(this.selectedClass);
  }

  selectClass(id) {
    this.selectedClass = id;
    for (const node of this.el.classList.querySelectorAll('.class-card')) {
      node.classList.toggle('is-selected', node.dataset.classId === id);
    }
    audio.play('ui');
  }

  showVictory() {
    const game = this.game;
    const hero = game.hero;
    const mins = Math.floor((hero.playTime || 0) / 60);
    const secs = Math.floor((hero.playTime || 0) % 60);
    this.el.victoryBody.innerHTML = `
      <p class="scene-prose">The Choir Pit goes quiet the way a held breath goes quiet. Marrow kneels at last, and the ash begins to fall <em>down</em> again.</p>
      <dl class="run-stats">
        <div><dt>Level</dt><dd>${hero.level}</dd></div>
        <div><dt>Foes felled</dt><dd>${game.stats.kills}</dd></div>
        <div><dt>Deaths</dt><dd>${game.stats.deaths}</dd></div>
        <div><dt>Time</dt><dd>${mins}m ${String(secs).padStart(2, '0')}s</dd></div>
        <div><dt>Gold</dt><dd>${hero.gold}</dd></div>
        <div><dt>Relics found</dt><dd>${game.stats.itemsFound}</dd></div>
      </dl>
      <p class="scene-prose small">The gate still stands. Voss will still cheat you. The moor has not stopped.</p>
      <div class="scene-actions">
        <button class="bone-button primary" type="button" data-action="return-town">Walk back to the gate</button>
        <button class="bone-button" type="button" data-action="quit-title">Begin a new chronicle</button>
      </div>
    `;
  }

  showDeath() {
    const game = this.game;
    const hero = game.hero;
    const penalty = Math.floor(hero.gold * 0.1);
    this.el.deathBody.innerHTML = `
      <p class="scene-prose">The lamp guttered. Something in the dark took note of your name.</p>
      <p class="death-penalty">${penalty ? `You will wake at Ashfall Gate, ${penalty} gold lighter.` : 'You will wake at Ashfall Gate with your purse intact.'}</p>
      <div class="scene-actions">
        <button class="bone-button primary" type="button" data-action="respawn">Rise at the gate</button>
        <button class="bone-button" type="button" data-action="quit-title">Abandon the chronicle</button>
      </div>
    `;
    this.el.sceneDead.hidden = false;
  }

  hideDeath() {
    this.el.sceneDead.hidden = true;
  }

  hideVictory() {
    this.el.sceneVictory.hidden = true;
  }

  /* ------------------------------------------------------------------ */
  /* HUD                                                                */
  /* ------------------------------------------------------------------ */

  buildSkillBar() {
    const game = this.game;
    const cls = game.cls;
    this.el.skillBar.replaceChildren(
      ...cls.skills.map((skill, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'skill';
        button.dataset.skill = skill.id;
        button.style.setProperty('--skill-color', cls.color);
        button.innerHTML = `
          <span class="skill-glyph"><svg viewBox="0 0 24 24">${skill.icon}</svg></span>
          <span class="skill-cd" data-cd></span>
          <span class="skill-rank" data-rank>1</span>
          <span class="skill-key">${index + 1}</span>
          <span class="skill-tip"><b>${skill.name}</b><i>${skill.cost} ether · ${skill.cooldown}s</i></span>
        `;
        button.addEventListener('click', () => {
          game.useSkill(index);
          this.el.skillBar.focus();
        });
        return button;
      }),
    );
  }

  syncHero() {
    const game = this.game;
    if (!game.hero) return;
    const hero = game.hero;
    this.el.levelBadge.textContent = hero.level;
    this.el.gold.textContent = hero.gold;
    this.el.potionHealth.textContent = hero.potions.health;
    this.el.potionMana.textContent = hero.potions.mana;
    if (game.boss && !game.boss.dead) {
      this.el.bossBar.hidden = false;
      this.el.bossName.textContent = game.boss.name;
    } else if (!game.boss) {
      this.el.bossBar.hidden = true;
    }
    if (this.panel === 'inventory' || this.panel === 'skills') this.refreshPanels();
  }

  update(dt) {
    this.minimapT -= dt;
    if (this.minimapT <= 0 && this.game.state !== 'title') {
      this.minimapT = 0.24;
      this.game.minimap()(this.el.minimap, this.game);
    }
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) this.el.flash.classList.remove('is-on');
    }
  }

  updateHud() {
    const game = this.game;
    const hero = game.hero;
    if (!hero) return;
    const hpPct = clamp(hero.hp / hero.maxHp, 0, 1);
    const manaPct = clamp(hero.mana / hero.maxMana, 0, 1);
    this.el.hpFill.style.height = `${hpPct * 100}%`;
    this.el.manaFill.style.height = `${manaPct * 100}%`;
    this.el.hpText.textContent = `${Math.ceil(hero.hp)} / ${hero.maxHp}`;
    this.el.manaText.textContent = `${Math.ceil(hero.mana)} / ${hero.maxMana}`;
    this.el.xpFill.style.width = `${clamp(hero.xp / hero.xpNext, 0, 1) * 100}%`;

    let i = 0;
    for (const skill of game.cls.skills) {
      const node = this.el.skillBar.children[i];
      if (node) {
        const remaining = Math.max(0, (hero.cooldowns[skill.id] || 0) - game.time);
        const cd = node.querySelector('[data-cd]');
        cd.style.height = `${(remaining / skill.cooldown) * 100}%`;
        node.classList.toggle('is-locked', hero.mana < skill.cost);
        const rank = hero.skills[skill.id] || 1;
        node.querySelector('[data-rank]').textContent = rank;
      }
      i += 1;
    }

    if (game.boss && !game.boss.dead) {
      this.el.bossBar.hidden = false;
      this.el.hud.classList.add('has-boss');
      this.el.bossFill.style.width = `${clamp(game.boss.hp / game.boss.maxHp, 0, 1) * 100}%`;
      this.el.bossName.textContent = game.boss.name;
    } else {
      this.el.bossBar.hidden = true;
      this.el.hud.classList.remove('has-boss');
    }

    const target = game.monsters.find((m) => m.id === game.player.targetId && !m.dead);
    if (target) {
      this.el.targetCard.hidden = false;
      this.el.targetName.textContent = target.name;
      this.el.targetFill.style.width = `${clamp(target.hp / target.maxHp, 0, 1) * 100}%`;
      const resists = Object.entries(target.resist || {})
        .filter(([, value]) => value >= 20)
        .map(([key]) => key)
        .join(' · ');
      this.el.targetMeta.textContent = `${target.kind === 'boss' ? 'Boss' : target.elite ? 'Elite' : 'Foe'}${
        resists ? ` · resists ${resists}` : ''
      }`;
    } else {
      this.el.targetCard.hidden = true;
    }

    this.el.levelBadge.textContent = hero.level;
    this.el.gold.textContent = hero.gold;
    this.el.potionHealth.textContent = hero.potions.health;
    this.el.potionMana.textContent = hero.potions.mana;
  }

  setZone(zone) {
    this.el.zoneName.textContent = zone.name;
    this.el.zoneSub.textContent = zone.subtitle;
    this.syncQuest();
  }

  syncQuest() {
    const game = this.game;
    if (!game.hero) return;
    const stage = game.hero.quest.stage;
    const text = game.questText();
    this.el.questLine.textContent = text;
    this.el.questLine.dataset.stage = String(stage);
    if (this.panel === 'quest') this.renderQuest();
  }

  toast(text, color = '#e2d6b8') {
    const node = document.createElement('div');
    node.className = 'toast';
    node.style.borderColor = color;
    node.innerHTML = `<span style="color:${color}">${escapeHtml(text)}</span>`;
    this.el.toasts.append(node);
    requestAnimationFrame(() => node.classList.add('is-in'));
    setTimeout(() => {
      node.classList.remove('is-in');
      setTimeout(() => node.remove(), 500);
    }, 4200);
    while (this.el.toasts.children.length > 5) this.el.toasts.firstElementChild.remove();
  }

  flashBig(text, color = '#f0e2c0') {
    this.el.flash.textContent = text;
    this.el.flash.style.color = color;
    this.el.flash.classList.add('is-on');
    this.flashT = 2.1;
  }

  updateMute(muted) {
    const button = document.querySelector('#btn-mute');
    if (!button) return;
    button.textContent = muted ? 'Sound off' : 'Sound on';
    button.setAttribute('aria-pressed', String(muted));
  }

  setHoverTarget(monster) {
    this.hoverMonster = monster;
    if (!monster) this.el.targetCard.hidden = true;
  }

  showBoss(boss) {
    this.el.bossBar.hidden = false;
    this.el.hud.classList.add('has-boss');
    this.el.bossName.textContent = boss.name;
    this.el.bossFill.style.width = '100%';
  }

  hideBoss() {
    this.el.bossBar.hidden = true;
    this.el.hud.classList.remove('has-boss');
  }

  fade(on) {
    this.el.fade.classList.toggle('is-on', Boolean(on));
  }

  resizeMinimap() {
    const size = 152;
    this.el.minimap.width = size;
    this.el.minimap.height = size;
  }

  /* ------------------------------------------------------------------ */
  /* Panels                                                             */
  /* ------------------------------------------------------------------ */

  bind() {
    // A touch has no hover, so a long press reads an item instead of wearing it.
    let pressTimer = 0;
    let pressAt = null;
    const isTouch = (event) => event.pointerType === 'touch' || event.pointerType === 'pen';

    document.addEventListener(
      'pointerdown',
      (event) => {
        if (this.el.tooltip.contains(event.target)) return;
        const slot = event.target.closest('[data-item-uid]');
        if (!slot) {
          if (this.tipPinned) this.hideTooltip();
          return;
        }
        if (!isTouch(event)) return;
        const item = this.findItem(slot.dataset.itemUid);
        pressAt = { x: event.clientX, y: event.clientY };
        clearTimeout(pressTimer);
        if (!item) return;
        pressTimer = setTimeout(() => {
          this.showTooltip(item, event.clientX, event.clientY, { pinned: true });
          this.suppressClick = true;
        }, 350);
      },
      true,
    );

    document.addEventListener('pointermove', (event) => {
      if (!pressAt) return;
      if (Math.hypot(event.clientX - pressAt.x, event.clientY - pressAt.y) > 12) {
        clearTimeout(pressTimer);
        pressAt = null;
      }
    });

    const endPress = () => {
      clearTimeout(pressTimer);
      pressAt = null;
    };
    document.addEventListener('pointerup', endPress);
    document.addEventListener('pointercancel', endPress);

    this.el.tooltip.addEventListener('click', () => {
      if (this.tipPinned) this.hideTooltip();
    });

    document.addEventListener('click', (event) => {
      // The tap that ends a long press must not also wear or sell the item.
      if (this.suppressClick) {
        this.suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const action = event.target.closest('[data-action]');
      if (!action) return;
      const { action: name } = action.dataset;
      const game = this.game;
      if (name === 'close') {
        this.closePanels();
      } else if (name === 'begin') {
        game.startNewGame(this.selectedClass);
      } else if (name === 'continue') {
        game.loadSave();
      } else if (name === 'newgame') {
        if (game.hero) game.save();
        this.closePanels();
        game.state = 'title';
        game.paused = false;
        game.hero = null;
        this.setScene('title');
        audio.play('uiClose');
      } else if (name === 'inventory') {
        this.togglePanel('inventory');
      } else if (name === 'skills') {
        this.togglePanel('skills');
      } else if (name === 'quest') {
        this.togglePanel('quest');
      } else if (name === 'help') {
        this.togglePanel('help');
      } else if (name === 'pause') {
        this.togglePause();
      } else if (name === 'fullscreen') {
        this.toggleFullscreen();
      } else if (name === 'mute') {
        game.toggleMute();
        // The pause panel carries the label, so redraw it after the toggle.
        if (this.panel === 'pause') this.renderPause();
      } else if (name === 'respawn') {
        game.respawn();
      } else if (name === 'quit-title') {
        this.closePanels();
        game.deleteSave();
        game.state = 'title';
        game.paused = false;
        game.hero = null;
        this.setScene('title');
      } else if (name === 'return-town') {
        game.returnToTown();
      } else if (name === 'equip') {
        game.equipItem(action.dataset.uid);
      } else if (name === 'unequip') {
        game.unequip(action.dataset.slot);
      } else if (name === 'sell') {
        game.sellItem(action.dataset.uid);
      } else if (name === 'sell-equipped') {
        game.sellEquipped(action.dataset.slot);
      } else if (name === 'buy') {
        game.buyItem(action.dataset.uid);
      } else if (name === 'buy-potion') {
        game.buyPotion(action.dataset.kind);
      } else if (name === 'drink') {
        game.drink(action.dataset.kind);
      } else if (name === 'skillup') {
        game.allocateSkill(action.dataset.skill);
      } else if (name === 'travel') {
        game.travelTo(action.dataset.zone);
      } else if (name === 'heal') {
        game.healAtShrine();
        this.renderDialog(this.currentNpc);
      } else if (name === 'open-travel') {
        game.openTravel();
      } else if (name === 'pause-resume') {
        this.togglePause();
      } else if (name === 'pause-save') {
        game.save();
        this.toast('Chronicle saved.', '#9ad8c0');
      }
    });

    // Tooltips for item slots.
    document.addEventListener('pointerover', (event) => {
      if (event.pointerType === 'touch') return;
      const slot = event.target.closest('[data-item-uid]');
      if (!slot) {
        this.hideTooltip();
        return;
      }
      const uid = slot.dataset.itemUid;
      const item = this.findItem(uid);
      if (item) this.showTooltip(item, event.clientX, event.clientY);
    });
    document.addEventListener('pointermove', (event) => {
      if (this.el.tooltip.hidden) return;
      this.positionTooltip(event.clientX, event.clientY);
    });
    document.addEventListener('pointerout', (event) => {
      if (this.tipPinned) return;
      if (event.target.closest('[data-item-uid]')) this.hideTooltip();
    });

    document.addEventListener('fullscreenchange', () => {
      this.syncFullscreenButton();
      this.game.resize();
      // The frame settles after the event; measure again once it has.
      requestAnimationFrame(() => this.game.resize());
    });

    window.addEventListener('keydown', (event) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        this.toggleFullscreen();
      }
    });

    this.el.titleBegin.addEventListener('click', () => {
      audio.init();
      this.game.startNewGame(this.selectedClass);
    });
    this.el.titleContinue.addEventListener('click', () => {
      audio.init();
      this.game.loadSave();
    });
  }

  findItem(uid) {
    const game = this.game;
    if (!game.hero) return null;
    for (const item of game.hero.inventory) if (item.uid === uid) return item;
    for (const slot of ['weapon', 'armor', 'helm', 'ring']) {
      const item = game.hero.equipped[slot];
      if (item && item.uid === uid) return item;
    }
    for (const item of game.shopStock) if (item.uid === uid) return item;
    return null;
  }

  isPanelOpen() {
    return Boolean(this.panel);
  }

  togglePanel(name) {
    if (this.panel === name) this.closePanels();
    else this.openPanel(name);
  }

  openPanel(name) {
    const panel = this.el.panels[name];
    if (!panel) return;
    this.closePanels(true);
    this.panel = name;
    panel.hidden = false;
    this.game.paused = true;
    document.body.classList.add('is-modal');
    if (name === 'inventory') this.renderInventory();
    if (name === 'skills') this.renderSkills();
    if (name === 'quest') this.renderQuest();
    if (name === 'help') this.renderHelp();
    if (name === 'travel') this.renderTravel();
    if (name === 'pause') this.renderPause();
    audio.play('uiOpen');
    const focusTarget = panel.querySelector('button');
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }

  closePanels(silent = false) {
    if (!this.panel) return;
    if (!silent) audio.play('uiClose');
    this.el.panels[this.panel].hidden = true;
    this.panel = null;
    if (this.game.state === 'playing') this.game.paused = false;
    document.body.classList.remove('is-modal');
    this.hideTooltip();
  }

  refreshPanels() {
    if (!this.panel) return;
    if (this.panel === 'inventory') this.renderInventory();
    else if (this.panel === 'skills') this.renderSkills();
    else if (this.panel === 'quest') this.renderQuest();
    else if (this.panel === 'shop') this.renderShop(this.currentNpc);
    else if (this.panel === 'travel') this.renderTravel();
    else if (this.panel === 'dialog') this.renderDialog(this.currentNpc);
  }

  togglePause() {
    if (this.game.state !== 'playing') return;
    if (this.panel === 'pause') this.closePanels();
    else this.openPanel('pause');
  }

  renderPause() {
    const body = this.el.panelBodies.pause;
    if (!body) return;
    const game = this.game;
    // A phone keeps its playfield clear of HUD buttons, so the panels and the
    // screen controls are gathered here instead of floating over the world.
    const phone = window.matchMedia?.('(max-width: 640px)').matches;
    body.innerHTML = `
      <p class="panel-prose">The lamp is still burning. Nothing moves while you rest.</p>
      <div class="pause-actions">
        <button class="bone-button primary" type="button" data-action="pause-resume">Return to the dark</button>
        ${
          phone
            ? `<div class="pause-nav">
                 <button class="bone-button" type="button" data-action="inventory">Pack</button>
                 <button class="bone-button" type="button" data-action="skills">Skills</button>
                 <button class="bone-button" type="button" data-action="quest">Task</button>
                 <button class="bone-button" type="button" data-action="help">Help</button>
               </div>`
            : ''
        }
        <button class="bone-button" type="button" data-action="pause-save">Save chronicle</button>
        <button class="bone-button" type="button" data-action="mute">${game.muted ? 'Sound off' : 'Sound on'}</button>
        ${phone ? '<button class="bone-button" type="button" data-action="fullscreen">Full screen</button>' : ''}
        <button class="bone-button" type="button" data-action="newgame">Abandon &amp; title</button>
      </div>
      <p class="panel-foot">${
        phone ? 'Tap the menu again or press Esc to return.' : 'Ashveil · a hand-drawn action RPG · best with headphones'
      }</p>
    `;
  }

  /* -------------------------- inventory ----------------------------- */

  renderInventory() {
    const game = this.game;
    const body = this.el.panelBodies.inventory;
    if (!body || !game.hero) return;
    const hero = game.hero;
    const stats = hero.stats;
    const doll = ['weapon', 'armor', 'helm', 'ring']
      .map((slot) => {
        const item = hero.equipped[slot];
        return `
          <button class="doll-slot ${item ? 'has-item' : ''}" type="button"
            ${item ? `data-action="unequip" data-slot="${slot}" data-item-uid="${item.uid}"` : 'disabled'}>
            <span class="doll-icon" style="--rarity:${item ? RARITY[item.rarity].color : '#4a4438'}">
              ${item ? `<svg viewBox="0 0 24 24">${ICONS[item.icon] || ICONS.ring}</svg>` : '<span class="empty-mark">·</span>'}
            </span>
            <span class="doll-label">${SLOT_LABELS[slot]}</span>
            <span class="doll-name" style="color:${item ? RARITY[item.rarity].color : '#6d6353'}">${item ? escapeHtml(item.name) : 'empty'}</span>
          </button>`;
      })
      .join('');

    const cells = [];
    for (let i = 0; i < 40; i += 1) {
      const item = hero.inventory[i];
      if (item) {
        cells.push(`
          <button class="pack-cell has-item" type="button" data-action="equip" data-uid="${item.uid}" data-item-uid="${item.uid}"
            style="--rarity:${RARITY[item.rarity].color}" aria-label="${escapeHtml(item.name)}">
            <svg viewBox="0 0 24 24">${ICONS[item.icon] || ICONS.ring}</svg>
          </button>`);
      } else {
        cells.push('<span class="pack-cell"></span>');
      }
    }

    body.innerHTML = `
      <div class="inventory-layout">
        <section class="doll">
          <h3 class="panel-subhead">Worn</h3>
          <div class="doll-grid">${doll}</div>
          <div class="hero-stats">
            <div><span>Damage</span><b>${(stats.minDmg || game.cls.stats.damage[0])}–${stats.maxDmg || game.cls.stats.damage[1]}</b></div>
            <div><span>Attack</span><b>${(stats.attackSpeed || game.cls.stats.attackSpeed).toFixed(2)}/s</b></div>
            <div><span>Armour</span><b>${hero.armor}</b></div>
            <div><span>Crit</span><b>${Math.round(hero.crit)}%</b></div>
            <div><span>Fire res</span><b>${Math.round(hero.resistFire)}%</b></div>
            <div><span>Shadow res</span><b>${Math.round(hero.resistShadow)}%</b></div>
            <div><span>Life steal</span><b>${(stats.leech || 0).toFixed(0)}%</b></div>
            <div><span>Move</span><b>+${(stats.moveSpeed || 0).toFixed(0)}%</b></div>
          </div>
          <p class="panel-foot">Click a worn piece to take it off. Click a pack item to wear it — hold one to read it against what you wear.</p>
        </section>
        <section class="pack">
          <div class="pack-head">
            <h3 class="panel-subhead">Pack</h3>
            <span class="gold-chip">${hero.gold} gold</span>
          </div>
          <div class="pack-grid">${cells.join('')}</div>
          <p class="panel-foot">${hero.inventory.length} / 40 carried · sell spoils to Peddler Voss</p>
        </section>
      </div>
    `;
  }

  /* ---------------------------- skills ------------------------------ */

  renderSkills() {
    const game = this.game;
    const body = this.el.panelBodies.skills;
    if (!body || !game.hero) return;
    const hero = game.hero;
    const cls = game.cls;
    const rows = cls.skills
      .map((skill) => {
        const rank = hero.skills[skill.id] || 1;
        const pips = Array.from({ length: skill.maxRank }, (_, i) => `<i class="${i < rank ? 'on' : ''}"></i>`).join('');
        return `
          <article class="skill-row" style="--skill-color:${cls.color}">
            <span class="skill-row-icon"><svg viewBox="0 0 24 24">${skill.icon}</svg></span>
            <div class="skill-row-text">
              <header>
                <h3>${escapeHtml(skill.name)}</h3>
                <span class="skill-pips">${pips}</span>
                <span class="skill-cost">${skill.cost} ether · ${skill.cooldown}s</span>
              </header>
              <p>${escapeHtml(skill.desc(rank))}</p>
              <p class="skill-next">${rank < skill.maxRank ? `Next rank: ${escapeHtml(skill.desc(rank + 1))}` : 'At its height.'}</p>
            </div>
            <button class="bone-button small" type="button" data-action="skillup" data-skill="${skill.id}"
              ${rank >= skill.maxRank || hero.skillPoints <= 0 ? 'disabled' : ''}>+</button>
          </article>`;
      })
      .join('');

    body.innerHTML = `
      <div class="skills-layout">
        <section>
          <div class="skills-head">
            <div>
              <h3 class="panel-subhead">${escapeHtml(cls.name)}</h3>
              <p class="panel-prose small">${escapeHtml(cls.epithet)}</p>
            </div>
            <span class="points-chip ${hero.skillPoints ? 'has-points' : ''}">${hero.skillPoints} skill point${hero.skillPoints === 1 ? '' : 's'}</span>
          </div>
          <div class="skill-rows">${rows}</div>
        </section>
        <aside class="character-sheet">
          <h3 class="panel-subhead">The Ninth Watch</h3>
          <dl>
            <div><dt>Level</dt><dd>${hero.level}</dd></div>
            <div><dt>Life</dt><dd>${hero.maxHp}</dd></div>
            <div><dt>Ether</dt><dd>${hero.maxMana}</dd></div>
            <div><dt>Armour</dt><dd>${hero.armor}</dd></div>
            <div><dt>Critical</dt><dd>${Math.round(hero.crit)}%</dd></div>
            <div><dt>Experience</dt><dd>${hero.xp} / ${hero.xpNext}</dd></div>
            <div><dt>Foes felled</dt><dd>${game.stats.kills}</dd></div>
            <div><dt>Deaths</dt><dd>${game.stats.deaths}</dd></div>
          </dl>
          <p class="panel-foot">Left click moves and attacks. Right click casts the last skill you used.</p>
        </aside>
      </div>
    `;
  }

  /* ---------------------------- quest ------------------------------- */

  renderQuest() {
    const game = this.game;
    const body = this.el.panelBodies.quest;
    if (!body || !game.hero) return;
    const stage = game.hero.quest.stage;
    const beats = [
      'Sister Maren keeps the last lamp in Ashfall Gate. She has been waiting for someone with a sword and no sense.',
      'The Bleakmoor is where the ash falls upward. Follow the old road east; the crypt mouth is at its end.',
      'The Ossuary holds nine thousand names. They are carved on the walls, and some of them are still moving.',
      'Marrow was a king, then a mourner, then a choir. The Choir Pit is where he kneels and will not stop singing.',
      'The Choir is silent. The ash falls down again. Somewhere below, something is still keeping time.',
    ];
    const done = Math.min(stage, 3);
    body.innerHTML = `
      <div class="quest-layout">
        <section>
          <h3 class="panel-subhead">The Ninth Watch</h3>
          <p class="quest-objective">${escapeHtml(game.questText())}</p>
          <p class="panel-prose">${escapeHtml(beats[done])}</p>
          <ol class="quest-steps">
            ${[
              ['Speak with Sister Maren', 0],
              ['Reach the Bleakmoor', 1],
              ['Descend the Ossuary', 2],
              ['Silence the Choir', 3],
              ['Return to the gate', 4],
            ]
              .map(
                ([label, index]) =>
                  `<li class="${stage > index ? 'is-done' : stage === index ? 'is-current' : ''}">
                    <span class="step-mark">${stage > index ? '✦' : stage === index ? '◈' : '·'}</span>${label}
                  </li>`,
              )
              .join('')}
          </ol>
        </section>
        <aside class="journal">
          <h3 class="panel-subhead">Field notes</h3>
          <p>Gold buys draughts and steel. Draughts buy time. Steel buys very little.</p>
          <p>Elites carry the good loot. Anything glowing gold is worth the walk.</p>
          <p>Foes have resistances. Fire hurts the bloated. Shadow barely touches bone.</p>
          <p>You may travel from any waypoint to a place you have already stood.</p>
          <p class="panel-foot">${game.stats.kills} foes felled · ${game.stats.deaths} deaths · ${game.stats.itemsFound} relics</p>
        </aside>
      </div>
    `;
  }

  /* ----------------------------- help ------------------------------- */

  renderHelp() {
    const body = this.el.panelBodies.help;
    if (!body) return;
    body.innerHTML = `
      <div class="help-grid">
        <section>
          <h3 class="panel-subhead">To play</h3>
          <ul class="key-list">
            <li><kbd>Left click</kbd><span>Move. Click a foe to chase and strike. Hold to keep walking.</span></li>
            <li><kbd>Right click</kbd><span>Cast the last skill you used.</span></li>
            <li><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><span>Cast skills.</span></li>
            <li><kbd>Q</kbd><span>Drink a healing draught.</span></li>
            <li><kbd>E</kbd><span>Drink an ether draught.</span></li>
            <li><kbd>I</kbd><span>Pack and worn gear.</span></li>
            <li><kbd>K</kbd><span>Skills and character sheet.</span></li>
            <li><kbd>J</kbd><span>The task, and what you know.</span></li>
            <li><kbd>Esc</kbd><span>Close a panel, or pause.</span></li>
            <li><kbd>M</kbd><span>Travel from a waypoint.</span></li>
            <li><kbd>Touch</kbd><span>Tap to move or strike. The skill buttons cast, and a long press reads a relic.</span></li>
          </ul>
        </section>
        <section>
          <h3 class="panel-subhead">How to survive</h3>
          <p class="panel-prose">Stand still and the dead will find you. Keep moving, keep the reach of your weapon between you and them.</p>
          <p class="panel-prose">Every zone has a waypoint. Every waypoint remembers the places you have been.</p>
          <p class="panel-prose">Rare and unique relics glow on the ground. Walk over them and click.</p>
          <p class="panel-prose">Orbs refill slowly at rest. Draughts are faster, and Voss sells them.</p>
          <p class="panel-foot">Click outside this panel or press Esc to return.</p>
        </section>
      </div>
    `;
  }

  /* ---------------------------- travel ------------------------------ */

  renderTravel() {
    const game = this.game;
    const list = document.querySelector('#travel-list');
    if (!list || !game.hero) return;
    const zones = ['town', 'moor', 'ossuary', 'choir'];
    list.innerHTML = zones
      .map((id) => {
        const def = ZONE_DEFS[id];
        const unlocked = game.hero.unlocked.includes(id);
        const here = game.zone && game.zone.id === id;
        return `
          <button class="travel-row ${here ? 'is-here' : ''}" type="button"
            ${unlocked && !here ? `data-action="travel" data-zone="${id}"` : 'disabled'}>
            <span class="travel-glyph">${id === 'town' ? '⌂' : id === 'moor' ? '✣' : id === 'ossuary' ? '☥' : '♆'}</span>
            <span class="travel-text">
              <b>${def.name}</b>
              <i>${unlocked ? def.subtitle : 'Unvisited. The stone is cold.'}</i>
            </span>
            <span class="travel-state">${here ? 'You are here' : unlocked ? 'Travel' : '???'}</span>
          </button>`;
      })
      .join('');
  }

  openTravel() {
    if (this.game.state !== 'playing') return;
    this.openPanel('travel');
    this.renderTravel();
  }

  /* ----------------------------- shop ------------------------------- */

  openShop(npc) {
    if (this.game.state !== 'playing') return;
    this.currentNpc = npc;
    this.game.refreshShop();
    this.openPanel('shop');
    this.renderShop(npc);
  }

  renderShop(npc) {
    const game = this.game;
    const body = this.el.panelBodies.shop;
    if (!body || !game.hero) return;
    const hero = game.hero;
    const stock = game.shopStock;
    const shopRows = stock.length
      ? stock
          .map(
            (item) => `
        <button class="shop-row" type="button" data-action="buy" data-uid="${item.uid}" data-item-uid="${item.uid}">
          <span class="shop-icon" style="--rarity:${RARITY[item.rarity].color}"><svg viewBox="0 0 24 24">${ICONS[item.icon] || ICONS.ring}</svg></span>
          <span class="shop-text">
            <b style="color:${RARITY[item.rarity].color}">${escapeHtml(item.name)}</b>
            <i>${RARITY[item.rarity].label} ${SLOT_LABELS[item.slot]} · level ${item.reqLvl}</i>
          </span>
          <span class="shop-price ${hero.gold < item.value ? 'cannot' : ''}">${item.value}g</span>
        </button>`,
          )
          .join('')
      : '<p class="panel-foot">Voss spreads empty hands. "Come back when the roads have been kinder."</p>';

    const sellRows = hero.inventory.length
      ? hero.inventory
          .map(
            (item) => `
        <button class="shop-row sell" type="button" data-action="sell" data-uid="${item.uid}" data-item-uid="${item.uid}">
          <span class="shop-icon" style="--rarity:${RARITY[item.rarity].color}"><svg viewBox="0 0 24 24">${ICONS[item.icon] || ICONS.ring}</svg></span>
          <span class="shop-text">
            <b style="color:${RARITY[item.rarity].color}">${escapeHtml(item.name)}</b>
            <i>${RARITY[item.rarity].label} ${SLOT_LABELS[item.slot]}</i>
          </span>
          <span class="shop-price">${item.value}g</span>
        </button>`,
          )
          .join('')
      : '<p class="panel-foot">Nothing in the pack to sell.</p>';

    body.innerHTML = `
      <div class="shop-head">
        <div>
          <p class="panel-prose small">"Everything has a price. Most things have two."</p>
        </div>
        <span class="gold-chip big">${hero.gold} gold</span>
      </div>
      <div class="shop-layout">
        <section>
          <h4 class="shop-section">Wares</h4>
          <div class="shop-list">${shopRows}</div>
          <div class="potion-shop">
            <button class="bone-button small" type="button" data-action="buy-potion" data-kind="health">Buy healing draught · 26g</button>
            <button class="bone-button small" type="button" data-action="buy-potion" data-kind="mana">Buy ether draught · 30g</button>
          </div>
        </section>
        <section>
          <h4 class="shop-section">Sell</h4>
          <div class="shop-list">${sellRows}</div>
          <p class="panel-foot">Click a pack item to sell it. Worn pieces are sold from the pack panel.</p>
        </section>
      </div>
    `;
  }

  /* ---------------------------- dialog ------------------------------ */

  openDialog(npc) {
    if (this.game.state !== 'playing') return;
    this.currentNpc = npc;
    this.openPanel('dialog');
    this.renderDialog(npc);
  }

  renderDialog(npc) {
    if (!npc) return;
    const body = this.el.panelBodies.dialog;
    const game = this.game;
    const stage = game.hero.quest.stage;
    const words = [
      `"You came up the road with the ash in your teeth. Good. That means you can still walk." She sets the lamp between you. "The moor has been singing again. Not the wind. Something under the crypt, keeping time."`,
      `"The crypt mouth is east, where the road gives out. Take the lamp's advice: do not stop to listen. Whatever keeps the time down there would like you to."`,
      `"You are still breathing. Then the Ossuary has not finished its inventory. Find the stair in the last chamber and go down before it decides where to file you."`,
      `"Marrow was a king who would not stop mourning. Now he is a choir that will not stop singing. Go down. Be rude about it."`,
      `"It is quiet. I had forgotten what the moor sounded like without a hymn under it. Sit. The lamp is warm and Voss is still overcharging."`,
    ];
    body.innerHTML = `
      <div class="dialog-layout">
        <div class="dialog-portrait">${CRESTS.skull}</div>
        <div class="dialog-text">
          <p class="dialog-line">${escapeHtml(words[Math.min(stage, words.length - 1)])}</p>
          <div class="dialog-actions">
            <button class="bone-button primary" type="button" data-action="heal">Mend my wounds</button>
            <button class="bone-button" type="button" data-action="close">Leave</button>
          </div>
          <p class="panel-foot">Mending is free. The lamp asks nothing. It never has.</p>
        </div>
      </div>
    `;
  }

  /* --------------------------- tooltips ----------------------------- */

  showTooltip(item, x, y, opts = {}) {
    const game = this.game;
    const info = describeItem(item);
    if (!info) return;
    const equipped = game.hero.equipped[item.slot];
    const worn = equipped && equipped.uid !== item.uid ? describeItem(equipped) : null;
    let compare = '';
    if (worn) {
      if (item.slot === 'weapon') {
        const diff = dps(item) - dps(equipped);
        compare = `<div class="tip-compare ${diff >= 0 ? 'better' : 'worse'}">${
          diff >= 0 ? '▲' : '▼'
        } ${Math.abs(diff).toFixed(1)} damage/s vs worn</div>`;
      } else {
        const diff = scoreItem(item) - scoreItem(equipped);
        compare = `<div class="tip-compare ${diff >= 0 ? 'better' : 'worse'}">${diff >= 0 ? '▲' : '▼'} ${
          diff >= 0 ? 'stronger' : 'weaker'
        } than worn</div>`;
      }
    }
    // The worn piece gets its own block, so the two can be read side by side
    // instead of guessing from a single verdict line.
    const block = (data) => `
      <div class="tip-name" style="color:${data.color}">${escapeHtml(data.name)}</div>
      <div class="tip-type">${escapeHtml(data.typeLine)}</div>
      <div class="tip-lines">${data.lines
        .map((line) => `<div class="${line.cls}">${escapeHtml(line.text)}</div>`)
        .join('')}</div>
    `;
    this.el.tooltip.innerHTML = `
      <div class="tip" style="--rarity:${info.color}">
        ${worn ? '<div class="tip-tag">In the pack</div>' : ''}
        ${block(info)}
        ${compare}
        ${
          worn
            ? `<div class="tip-worn">
                <div class="tip-tag">Worn · ${escapeHtml(SLOT_LABELS[item.slot])}</div>
                ${block(worn)}
              </div>`
            : ''
        }
        ${info.flavor ? `<div class="tip-flavor">${escapeHtml(info.flavor)}</div>` : ''}
        <div class="tip-req">Requires level ${info.reqLvl}</div>
        <div class="tip-value">Worth ${info.value} gold</div>
      </div>
    `;
    this.tipPinned = Boolean(opts.pinned);
    this.el.tooltip.classList.toggle('is-pinned', this.tipPinned);
    this.el.tooltip.hidden = false;
    if (!this.tipPinned) this.positionTooltip(x, y);
  }

  positionTooltip(x, y) {
    if (this.tipPinned) return;
    const tip = this.el.tooltip;
    const width = 260;
    const height = tip.offsetHeight || 200;
    let left = x + 18;
    if (left + width > window.innerWidth - 12) left = x - width - 18;
    let top = y + 14;
    if (top + height > window.innerHeight - 12) top = Math.max(12, window.innerHeight - height - 12);
    tip.style.left = `${Math.max(12, left)}px`;
    tip.style.top = `${top}px`;
  }

  hideTooltip() {
    this.el.tooltip.hidden = true;
    this.el.tooltip.classList.remove('is-pinned');
    this.tipPinned = false;
  }

  /* --------------------------- fullscreen --------------------------- */

  toggleFullscreen() {
    const root = this.el.root;
    if (!root) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
      return;
    }
    if (!root.requestFullscreen) {
      this.toast('Full screen is not available in this browser.', '#e8a45c');
      return;
    }
    root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {
      this.toast('Full screen was refused.', '#e8a45c');
    });
  }

  syncFullscreenButton() {
    const button = this.el.fullscreen;
    if (!button) return;
    const on = Boolean(document.fullscreenElement);
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? 'Windowed' : 'Full screen';
  }
}
