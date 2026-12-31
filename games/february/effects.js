/* Subtle ambient light only. It never classifies or scores the player's answers. */
(function () {
  'use strict';
  class FebruaryAtmosphere {
    constructor(canvas) {
      this.canvas = canvas;
      this.context = canvas.getContext('2d');
      this.target = { warm: 0 };
      this.current = { warm: 0 };
      this.enabled = true;
      this.active = false;
      this.paused = false;
      this.frame = null;
      this.lastTime = null;
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(canvas);
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = rect.width;
      this.height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(rect.width * dpr);
      this.canvas.height = Math.round(rect.height * dpr);
      if (this.context) this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    setTarget(target) {
      this.target = { warm: Math.max(0, Math.min(1, Number(target.warm) || 0)) };
      this.sync();
    }

    reset() {
      this.target = { warm: 0 };
      this.current = { warm: 0 };
      this.clear();
      this.sync();
    }

    configure({ enabled = this.enabled, active = this.active, paused = this.paused } = {}) {
      this.enabled = enabled;
      this.active = active;
      this.paused = paused;
      this.sync();
    }

    sync() {
      const hasWeather = this.target.warm + this.current.warm > .001;
      if (this.enabled && this.active && !this.paused && hasWeather && this.context) {
        if (this.frame === null) {
          this.lastTime = null;
          this.frame = requestAnimationFrame(time => this.tick(time));
        }
      } else {
        if (this.frame !== null) cancelAnimationFrame(this.frame);
        this.frame = null;
        this.lastTime = null;
        if (!this.enabled || !this.active || !hasWeather) this.clear();
      }
    }

    clear() {
      if (this.context) this.context.clearRect(0, 0, this.width, this.height);
    }

    tick(time) {
      this.frame = null;
      const dt = this.lastTime === null ? 0 : Math.min((time - this.lastTime) / 1000, .05);
      this.lastTime = time;
      this.current.warm += (this.target.warm - this.current.warm) * (1 - Math.exp(-dt * 3));
      if (Math.abs(this.target.warm - this.current.warm) < .001) this.current.warm = this.target.warm;
      this.clear();
      if (this.width && this.height) {
        this.drawWarmth(dt, time / 1000);
      }
      const hasWeather = this.target.warm + this.current.warm > .001;
      if (this.enabled && this.active && !this.paused && hasWeather) {
        this.frame = requestAnimationFrame(next => this.tick(next));
      }
    }

    drawWarmth(dt, time) {
      const strength = this.current.warm;
      if (strength <= 0) return;
      const context = this.context;
      // A restrained glow behind the character, never a veil over the face.
      const visibility = Math.sqrt(strength) * .22;
      // Fixed light sources breathe through a broad, feathered radius. There
      // are no outlines or moving rings; only the extent of the haze changes.
      const halos = [
        [.13, .13, .18], [.5, .23, .16], [.87, .12, .19],
        [.19, .45, .18], [.78, .48, .17],
        [.1, .79, .19], [.49, .84, .17], [.91, .8, .18]
      ];
      for (const [x, y, radius] of halos) {
        // Nearly synchronized sources make the whole breath readable. The
        // previous opposing phases hid the change in the combined light.
        const pulse = .5 + .5 * Math.sin(time * (Math.PI * 2 / 4) + x * .35);
        const reach = radius * this.width * (.8 + pulse * .5);
        const glow = .65 + pulse * .35;
        const gradient = context.createRadialGradient(x * this.width, y * this.height, 0,
          x * this.width, y * this.height, reach);
        gradient.addColorStop(0, `rgba(255,244,232,${visibility * .98 * glow})`);
        gradient.addColorStop(.3, `rgba(255,215,189,${visibility * .82 * glow})`);
        gradient.addColorStop(.65, `rgba(248,192,164,${visibility * .38 * glow})`);
        gradient.addColorStop(1, 'rgba(246,188,159,0)');
        context.fillStyle = gradient;
        context.fillRect(0, 0, this.width, this.height);
      }
    }
  }
  window.FebruaryAtmosphere = FebruaryAtmosphere;
})();
