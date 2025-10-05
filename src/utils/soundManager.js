// Sound Manager using Web Audio API
class SoundManager {
  constructor() {
    this.audioContext = null;
    this.masterGain = null;
    this.sounds = {};
    this.isEnabled = true;
    this.volume = 1.0;
    this.init();
  }

  init() {
    try {
      // Create audio context
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      // Create a master gain node to control overall volume/mute
      this.masterGain = this.audioContext.createGain();
      this.masterGain.gain.setValueAtTime(1.0, this.audioContext.currentTime);
      this.masterGain.connect(this.audioContext.destination);
      this.createSounds();
      console.log('🔊 Sound system initialized');
    } catch (error) {
      console.warn('⚠️ Audio not supported:', error);
      this.isEnabled = false;
    }
  }

  createSounds() {
    if (!this.audioContext) return;

    // Create different sound effects using oscillators
    this.sounds = {
      eat: this.createEatSound(),
      death: this.createDeathSound(),
      powerup: this.createPowerUpSound(),
      collision: this.createCollisionSound(),
      menu: this.createMenuSound(),
      join: this.createJoinSound(),
      leave: this.createLeaveSound()
    };
  }

  createEatSound() {
    return () => {
      if (!this.isEnabled || !this.audioContext) return;
      
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain);
      
      oscillator.frequency.setValueAtTime(800, this.audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(1200, this.audioContext.currentTime + 0.1);
      
      gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(this.volume * 0.5, this.audioContext.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.1);
      
      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + 0.1);
    };
  }

  createDeathSound() {
    return () => {
      if (!this.isEnabled || !this.audioContext) return;
      
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain);
      
      oscillator.frequency.setValueAtTime(400, this.audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(100, this.audioContext.currentTime + 0.3);
      
      gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(this.volume, this.audioContext.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.3);
      
      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + 0.3);
    };
  }

  createPowerUpSound() {
    return () => {
      if (!this.isEnabled || !this.audioContext) return;
      
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain);
      
      oscillator.frequency.setValueAtTime(600, this.audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(1000, this.audioContext.currentTime + 0.2);
      oscillator.frequency.exponentialRampToValueAtTime(800, this.audioContext.currentTime + 0.4);
      
      gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(this.volume * 0.7, this.audioContext.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.4);
      
      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + 0.4);
    };
  }

  createCollisionSound() {
    return () => {
      if (!this.isEnabled || !this.audioContext) return;
      
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain);
      
      oscillator.frequency.setValueAtTime(200, this.audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(50, this.audioContext.currentTime + 0.2);
      
      gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(this.volume * 0.8, this.audioContext.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.2);
      
      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + 0.2);
    };
  }

  createMenuSound() {
    return () => {
      if (!this.isEnabled || !this.audioContext) return;
      
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain);
      
      oscillator.frequency.setValueAtTime(500, this.audioContext.currentTime);
      oscillator.frequency.linearRampToValueAtTime(600, this.audioContext.currentTime + 0.1);
      
      gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(this.volume * 0.3, this.audioContext.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.1);
      
      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + 0.1);
    };
  }

  createJoinSound() {
    return () => {
      if (!this.isEnabled || !this.audioContext) return;
      
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain);
      
      oscillator.frequency.setValueAtTime(300, this.audioContext.currentTime);
      oscillator.frequency.linearRampToValueAtTime(500, this.audioContext.currentTime + 0.15);
      oscillator.frequency.linearRampToValueAtTime(700, this.audioContext.currentTime + 0.3);
      
      gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(this.volume * 0.4, this.audioContext.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.3);
      
      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + 0.3);
    };
  }

  createLeaveSound() {
    return () => {
      if (!this.isEnabled || !this.audioContext) return;
      
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(this.audioContext.destination);
      
      oscillator.frequency.setValueAtTime(500, this.audioContext.currentTime);
      oscillator.frequency.linearRampToValueAtTime(300, this.audioContext.currentTime + 0.2);
      
      gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(this.volume * 0.4, this.audioContext.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.2);
      
      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + 0.2);
    };
  }

  playSound(soundName) {
    if (!this.isEnabled || !this.sounds[soundName]) return;
    
    try {
      // Resume audio context if suspended (required by some browsers)
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume();
      }
      this.sounds[soundName]();
    } catch (error) {
      console.warn('⚠️ Error playing sound:', error);
    }
  }

  setVolume(volume) {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  toggle() {
    this.isEnabled = !this.isEnabled;
    // Suspend/resume the audio context for guaranteed mute
    if (this.audioContext) {
      if (this.isEnabled && this.audioContext.state === 'suspended') {
        this.audioContext.resume();
      } else if (!this.isEnabled && this.audioContext.state === 'running') {
        // Also set master gain to 0 before suspension to avoid clicks
        if (this.masterGain) {
          this.masterGain.gain.setValueAtTime(0.0, this.audioContext.currentTime);
        }
        this.audioContext.suspend();
      }
    }
    // Keep master gain aligned when enabled
    if (this.masterGain && this.isEnabled) {
      this.masterGain.gain.setValueAtTime(1.0, this.audioContext.currentTime);
    }
    // Keep simple semantics: volume full when enabled, 0 when disabled
    this.volume = this.isEnabled ? 1.0 : 0.0;
    console.log(`🔊 Sound ${this.isEnabled ? 'enabled' : 'disabled'} (volume: ${this.volume})`);
    return this.isEnabled;
  }

  enable() {
    this.isEnabled = true;
    this.volume = 1.0;
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(1.0, this.audioContext.currentTime);
    }
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }

  disable() {
    this.isEnabled = false;
    this.volume = 0.0;
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(0.0, this.audioContext.currentTime);
    }
    if (this.audioContext && this.audioContext.state === 'running') {
      this.audioContext.suspend();
    }
  }

  get enabled() {
    return this.isEnabled;
  }
}

// Create global sound manager instance
const soundManager = new SoundManager();

export default soundManager;
