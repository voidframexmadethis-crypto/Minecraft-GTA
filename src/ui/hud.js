export class HUD {
  constructor() {
    this.hud = document.getElementById('hud');
    this.healthFill = document.getElementById('health-fill');
    this.moneyEl = document.getElementById('money');
    this.clockEl = document.getElementById('clock');
    this.speedEl = document.getElementById('speed');
    this.stars = Array.from(document.querySelectorAll('#stars .star'));
    this.toastEl = document.getElementById('toast');
    this.districtEl = document.getElementById('district');
    this.hotbar = document.getElementById('hotbar');
    this.damageFlash = document.getElementById('damage-flash');
    this.wastedEl = document.getElementById('wasted');
    this.overlay = document.getElementById('overlay');
    this.status = document.getElementById('overlay-status');
    this.playBtn = document.getElementById('play');
    this.crosshair = document.getElementById('crosshair');
    this.modeHint = document.getElementById('mode-hint');

    this._lastHealth = -1;
    this._lastMoney = -1;
    this._lastStars = -1;
    this._lastClock = '';
    this._lastSpeed = '';
    this._toastTimer = 0;
    this._flashTimer = 0;
  }

  setStatus(text) {
    if (this.status) this.status.textContent = text;
  }

  enablePlay() {
    if (this.playBtn) this.playBtn.disabled = false;
  }

  show() {
    this.hud.classList.remove('hidden');
    this.overlay.classList.add('hidden');
  }

  hideOverlay() {
    this.overlay.classList.add('hidden');
  }

  buildHotbar(items) {
    this.hotbar.innerHTML = '';
    this.slots = items.map((item, i) => {
      const el = document.createElement('div');
      el.className = 'slot' + (i === 0 ? ' active' : '');
      const swatch = document.createElement('div');
      swatch.className = 'swatch';
      swatch.style.background = item.color;
      const num = document.createElement('span');
      num.textContent = String(i + 1);
      num.style.position = 'relative';
      el.appendChild(swatch);
      el.appendChild(num);
      this.hotbar.appendChild(el);
      return el;
    });
  }

  setActiveSlot(index) {
    if (!this.slots) return;
    this.slots.forEach((el, i) => el.classList.toggle('active', i === index));
  }

  updateHealth(health) {
    const clamped = Math.max(0, Math.min(100, health));
    if (Math.abs(clamped - this._lastHealth) < 0.5) return;
    this._lastHealth = clamped;
    this.healthFill.style.width = clamped + '%';
    this.healthFill.style.background =
      clamped > 55 ? 'linear-gradient(90deg,#3ee06a,#9bf06a)'
        : clamped > 25 ? 'linear-gradient(90deg,#e0a33e,#f0cf6a)'
          : 'linear-gradient(90deg,#d63b3b,#f06a6a)';
  }

  updateMoney(money) {
    if (money === this._lastMoney) return;
    this._lastMoney = money;
    this.moneyEl.textContent = '$' + money.toLocaleString('en-US');
  }

  updateStars(count) {
    if (count === this._lastStars) return;
    this._lastStars = count;
    this.stars.forEach((el, i) => el.classList.toggle('on', i < count));
  }

  updateClock(hours) {
    const h = Math.floor(hours) % 24;
    const m = Math.floor((hours % 1) * 60);
    const text = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    if (text === this._lastClock) return;
    this._lastClock = text;
    this.clockEl.textContent = text;
  }

  updateSpeed(kmh, inCar) {
    const text = inCar ? `${Math.round(kmh)} KM/H` : '';
    if (text === this._lastSpeed) return;
    this._lastSpeed = text;
    this.speedEl.textContent = text;
  }

  updateDistrict(name) {
    if (this.districtEl.textContent === name) return;
    this.districtEl.textContent = name;
  }

  toast(text, duration = 1.6) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    this._toastTimer = duration;
  }

  flashDamage() {
    this.damageFlash.classList.add('on');
    this._flashTimer = 0.18;
  }

  showWasted(on) {
    this.wastedEl.classList.toggle('hidden', !on);
  }

  setThirdPerson(on) {
    this.modeHint.textContent = on
      ? 'THIRD PERSON — V camera · F enter/exit vehicle'
      : 'FIRST PERSON — V camera · F enter/exit vehicle';
  }

  tick(dt) {
    if (this._toastTimer > 0) {
      this._toastTimer -= dt;
      if (this._toastTimer <= 0) this.toastEl.classList.remove('show');
    }
    if (this._flashTimer > 0) {
      this._flashTimer -= dt;
      if (this._flashTimer <= 0) this.damageFlash.classList.remove('on');
    }
  }
}
