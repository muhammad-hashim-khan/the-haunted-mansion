import { GameSettings } from '../types/game';

export type MusicState =
  | 'EXPLORATION'
  | 'SUSPICION'
  | 'GHOST_NEARBY'
  | 'CHASE'
  | 'SAFE_MOMENT'
  | 'GAME_OVER';

export interface SpatialVec3 {
  x: number;
  y: number;
  z: number;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private ambientStarted = false;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private suspicionOsc: OscillatorNode | null = null;
  private suspicionGain: GainNode | null = null;
  private nearbyGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private chaseGain: GainNode | null = null;
  private chaseOsc: OscillatorNode | null = null;
  private heartbeatTimer: number | null = null;
  private thunderTimer: number | null = null;

  private masterVol = 0.8;
  private musicVol = 0.65;
  private sfxVol = 0.85;

  private isChasing = false;
  private isHiding = false;
  private ghostProximity = 100;
  private musicState: MusicState = 'EXPLORATION';
  private lastSoundTime = new Map<string, number>();
  private appPaused = false;

  public setAppPaused(paused: boolean) {
    this.appPaused = paused;
    if (!this.ctx) return;
    if (paused && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    } else if (!paused && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  public init() {
    if (this.appPaused) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    this.masterGain.gain.value = this.masterVol;
    this.musicGain.gain.value = this.musicVol;
    this.sfxGain.gain.value = this.sfxVol;

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
  }

  public applySettings(settings: GameSettings) {
    this.masterVol = settings.masterVolume;
    this.musicVol = settings.musicVolume;
    this.sfxVol = settings.sfxVolume;

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.masterVol, now, 0.05);
    this.musicGain?.gain.setTargetAtTime(this.musicVol, now, 0.05);
    this.sfxGain?.gain.setTargetAtTime(this.sfxVol, now, 0.05);
  }

  private canPlay(key: string, minGapMs: number): boolean {
    if (this.appPaused) return false;
    const now = performance.now();
    const prev = this.lastSoundTime.get(key) ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastSoundTime.set(key, now);
    return true;
  }

  public updateListener(pos: SpatialVec3, forward: SpatialVec3, up: SpatialVec3) {
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;
    try {
      if (listener.positionX) {
        listener.positionX.setValueAtTime(pos.x, now);
        listener.positionY.setValueAtTime(pos.y, now);
        listener.positionZ.setValueAtTime(pos.z, now);
        listener.forwardX.setValueAtTime(forward.x, now);
        listener.forwardY.setValueAtTime(forward.y, now);
        listener.forwardZ.setValueAtTime(forward.z, now);
        listener.upX.setValueAtTime(up.x, now);
        listener.upY.setValueAtTime(up.y, now);
        listener.upZ.setValueAtTime(up.z, now);
      } else {
        listener.setPosition(pos.x, pos.y, pos.z);
        listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
      }
    } catch {
      // ignore listener update failures
    }
  }

  private connectNode(
    sourceOutput: AudioNode,
    worldPos?: SpatialVec3,
    refDistance = 2.5,
    maxDistance = 26
  ): PannerNode | null {
    if (!this.ctx || !this.sfxGain) return null;
    if (!worldPos) {
      sourceOutput.connect(this.sfxGain);
      return null;
    }

    const panner = this.ctx.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDistance;
    panner.maxDistance = maxDistance;
    panner.rolloffFactor = 1.15;

    const now = this.ctx.currentTime;
    if (panner.positionX) {
      panner.positionX.setValueAtTime(worldPos.x, now);
      panner.positionY.setValueAtTime(worldPos.y, now);
      panner.positionZ.setValueAtTime(worldPos.z, now);
    } else {
      panner.setPosition(worldPos.x, worldPos.y, worldPos.z);
    }

    sourceOutput.connect(panner);
    panner.connect(this.sfxGain);
    return panner;
  }

  public startAmbience() {
    this.init();
    if (!this.ctx || !this.musicGain || !this.sfxGain || this.ambientStarted) return;
    this.ambientStarted = true;

    const ctx = this.ctx;

    // 1. Eerie sub-bass exploration drone
    this.droneOsc1 = ctx.createOscillator();
    this.droneOsc2 = ctx.createOscillator();
    const droneGain = ctx.createGain();
    const droneFilter = ctx.createBiquadFilter();

    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 46;
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 69.3;

    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 140;
    droneGain.gain.value = 0.13;

    this.droneOsc1.connect(droneFilter);
    this.droneOsc2.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.musicGain);

    this.droneOsc1.start();
    this.droneOsc2.start();

    // 2. Suspicion high-harmonic dissonant shimmer pad
    this.suspicionOsc = ctx.createOscillator();
    this.suspicionGain = ctx.createGain();
    const susFilter = ctx.createBiquadFilter();
    this.suspicionOsc.type = 'sine';
    this.suspicionOsc.frequency.value = 138.59; // C#3 eerie tension
    susFilter.type = 'bandpass';
    susFilter.frequency.value = 280;
    this.suspicionGain.gain.value = 0;

    this.suspicionOsc.connect(susFilter);
    susFilter.connect(this.suspicionGain);
    this.suspicionGain.connect(this.musicGain);
    this.suspicionOsc.start();

    // 3. Nearby ghost low-frequency pulse
    const nearbyOsc = ctx.createOscillator();
    this.nearbyGain = ctx.createGain();
    nearbyOsc.type = 'triangle';
    nearbyOsc.frequency.value = 54;
    this.nearbyGain.gain.value = 0;
    nearbyOsc.connect(this.nearbyGain);
    this.nearbyGain.connect(this.musicGain);
    nearbyOsc.start();

    // 4. Continuous Rain + Wind Noise Buffer
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 420;
    this.windFilter.Q.value = 0.7;

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.22;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.11;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(this.windFilter.frequency);
    lfo.start();

    noiseSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.sfxGain);
    noiseSource.start();

    // 5. Chase intense pulse layer
    this.chaseOsc = ctx.createOscillator();
    this.chaseGain = ctx.createGain();
    const chaseFilter = ctx.createBiquadFilter();
    this.chaseOsc.type = 'sawtooth';
    this.chaseOsc.frequency.value = 92;
    chaseFilter.type = 'lowpass';
    chaseFilter.frequency.value = 540;
    this.chaseGain.gain.value = 0;

    const chaseLfo = ctx.createOscillator();
    const chaseLfoGain = ctx.createGain();
    chaseLfo.frequency.value = 4.8;
    chaseLfoGain.gain.value = 0.11;
    chaseLfo.connect(chaseLfoGain);
    chaseLfoGain.connect(this.chaseGain.gain);
    chaseLfo.start();

    this.chaseOsc.connect(chaseFilter);
    chaseFilter.connect(this.chaseGain);
    this.chaseGain.connect(this.musicGain);
    this.chaseOsc.start();

    // Periodic distant thunder
    const scheduleThunder = () => {
      const delay = 14000 + Math.random() * 20000;
      this.thunderTimer = window.setTimeout(() => {
        this.playThunder();
        scheduleThunder();
      }, delay);
    };
    scheduleThunder();

    // Heartbeat + hiding breathing loop
    const tickHeartbeat = () => {
      const near = this.ghostProximity < 16 || this.isChasing || this.isHiding;
      if (near && this.ctx && this.ctx.state === 'running' && this.musicState !== 'GAME_OVER') {
        const intensity = this.isChasing
          ? 0.52
          : Math.max(0.12, 1 - this.ghostProximity / 16) * 0.42;
        this.playHeartbeat(intensity);
        if (this.isHiding && Math.random() < 0.45) {
          this.playBreathing(this.ghostProximity < 8 ? 0.14 : 0.08);
        }
      }
      const rate = this.isChasing ? 400 : this.ghostProximity < 8 ? 520 : 840;
      this.heartbeatTimer = window.setTimeout(tickHeartbeat, rate);
    };
    tickHeartbeat();
  }

  public setMusicState(next: MusicState) {
    if (this.musicState === next) return;
    this.musicState = next;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const susTarget = next === 'SUSPICION' ? 0.09 : next === 'GHOST_NEARBY' ? 0.05 : 0;
    const nearTarget = next === 'GHOST_NEARBY' ? 0.14 : next === 'CHASE' ? 0.1 : 0;
    const chaseTarget = next === 'CHASE' ? 0.2 : 0;

    this.suspicionGain?.gain.setTargetAtTime(susTarget, now, 0.55);
    this.nearbyGain?.gain.setTargetAtTime(nearTarget, now, 0.45);
    this.chaseGain?.gain.setTargetAtTime(chaseTarget, now, 0.25);
  }

  public setEnvironmentState(
    isIndoor: boolean,
    ghostDist: number,
    chasing: boolean,
    hiding: boolean,
    areaName = '',
    suspicionActive = false
  ) {
    this.ghostProximity = ghostDist;
    this.isChasing = chasing;
    this.isHiding = hiding;

    if (this.musicState !== 'GAME_OVER') {
      if (chasing) {
        this.setMusicState('CHASE');
      } else if (ghostDist < 14) {
        this.setMusicState('GHOST_NEARBY');
      } else if (suspicionActive) {
        this.setMusicState('SUSPICION');
      } else if (hiding) {
        this.setMusicState('SAFE_MOMENT');
      } else {
        this.setMusicState('EXPLORATION');
      }
    }

    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Room-aware wind & rain acoustics
    const draftyRoom = /Living|Dining|Corridor|Attic|Grounds|Porch/i.test(areaName);
    const basementRoom = /Basement|Boiler|Electrical|Experiment|Laboratory/i.test(areaName);

    if (this.windFilter) {
      const targetFreq = !isIndoor ? 540 : draftyRoom ? 320 : basementRoom ? 120 : 210;
      this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.35);
    }
    if (this.windGain) {
      const targetGain = !isIndoor ? 0.26 : draftyRoom ? 0.18 : basementRoom ? 0.08 : 0.13;
      this.windGain.gain.setTargetAtTime(targetGain, now, 0.35);
    }
  }

  public playBreathing(volume = 0.09) {
    if (!this.ctx || !this.sfxGain) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.85);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.Q.value = 1.8;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.32);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.82);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
      src.start(now);
    } catch {
      // ignore
    }
  }

  public playGhostBreathing(worldPos?: SpatialVec3) {
    if (!this.ctx || !this.sfxGain || !this.canPlay('ghost_breath', 1600)) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 1.1);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(290, now);
      filter.Q.value = 3.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

      src.connect(filter);
      filter.connect(gain);
      const panner = this.connectNode(gain, worldPos, 2.5, 22);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
        panner?.disconnect();
      };
      src.start(now);
    } catch {
      // ignore
    }
  }

  public playGhostScream(worldPos?: SpatialVec3) {
    if (!this.ctx || !this.sfxGain || !this.canPlay('ghost_scream', 2500)) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      [410, 587, 830].forEach((freq) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + 1.15);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(980, now);
        filter.Q.value = 2.4;

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

        osc.connect(filter);
        filter.connect(gain);
        const panner = this.connectNode(gain, worldPos, 4, 34);
        osc.onended = () => {
          osc.disconnect();
          filter.disconnect();
          gain.disconnect();
          panner?.disconnect();
        };
        osc.start(now);
        osc.stop(now + 1.22);
      });
    } catch {
      // ignore
    }
  }

  public playPipeNoise(worldPos?: SpatialVec3) {
    if (!this.ctx || !this.sfxGain || !this.canPlay('pipe', 1200)) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145 + Math.random() * 45, now);
      osc.frequency.linearRampToValueAtTime(118, now + 0.9);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(gain);
      const panner = this.connectNode(gain, worldPos, 3, 24);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
        panner?.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.98);
    } catch {
      // ignore
    }
  }

  public playMetallicClang(worldPos?: SpatialVec3) {
    if (!this.ctx || !this.sfxGain || !this.canPlay('clang', 900)) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      [310, 487, 792].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        gain.gain.setValueAtTime(0.09 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(gain);
        const panner = this.connectNode(gain, worldPos, 3, 26);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
          panner?.disconnect();
        };
        osc.start(now);
        osc.stop(now + 0.68);
      });
    } catch {
      // ignore
    }
  }

  public playThunder() {
    if (!this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const bufferSize = ctx.sampleRate * 2.5;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.9));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(45, now + 2.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.45, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(now);
  }

  public playFootstep(sprinting: boolean, outdoor: boolean) {
    if (!this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(
      outdoor ? 120 + Math.random() * 35 : 85 + Math.random() * 20,
      now
    );
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.08);

    filter.type = 'lowpass';
    filter.frequency.value = outdoor ? 480 : 320;

    const vol = sprinting ? 0.22 : 0.13;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.1);

    if (!outdoor && Math.random() < 0.22) {
      this.playCreak(0.08);
    }
  }

  public playGhostFootstep(distanceOrPos: number | SpatialVec3) {
    if (!this.ctx || !this.sfxGain || !this.canPlay('ghost_step', 180)) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const isVec = typeof distanceOrPos !== 'number';
    if (!isVec && distanceOrPos > 24) return;
    const atten = isVec ? 1.0 : Math.max(0, 1 - distanceOrPos / 24);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(64, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.16);

    gain.gain.setValueAtTime(0.34 * atten, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    const panner = isVec ? this.connectNode(gain, distanceOrPos, 2.2, 26) : null;
    if (!panner) gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      panner?.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playCreak(volume = 0.16, worldPos?: SpatialVec3) {
    if (!this.ctx || !this.sfxGain || !this.canPlay('creak', 250)) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const base = 180 + Math.random() * 110;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.72, now + 0.22);
    osc.frequency.linearRampToValueAtTime(base * 0.88, now + 0.38);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 4;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(filter);
    filter.connect(gain);
    const panner = this.connectNode(gain, worldPos, 2.5, 22);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
      panner?.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playDoor(type: 'open' | 'close' | 'locked' | 'slam', worldPos?: SpatialVec3) {
    if (!this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (type === 'open') {
      this.playCreak(0.18, worldPos);
    } else if (type === 'close' || type === 'slam') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(type === 'slam' ? 95 : 75, now);
      osc.frequency.exponentialRampToValueAtTime(22, now + (type === 'slam' ? 0.35 : 0.16));
      gain.gain.setValueAtTime(type === 'slam' ? 0.55 : 0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (type === 'slam' ? 0.38 : 0.18));
      osc.connect(gain);
      const panner = this.connectNode(gain, worldPos, 3.0, 26);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
        panner?.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.4);
    } else {
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.08;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(240 + i * 40, t);
        osc.frequency.exponentialRampToValueAtTime(90, t + 0.05);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
        osc.start(t);
        osc.stop(t + 0.07);
      }
    }
  }

  public playFlashlightClick() {
    if (!this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.028);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playPickup() {
    if (!this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [440, 587.33];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.14, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.26);
    });
  }

  public playInventoryOpen() {
    if (!this.ctx || !this.sfxGain) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.14);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.linearRampToValueAtTime(1150, now + 0.12);
      filter.Q.value = 1.6;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
      src.start(now);
    } catch {
      // ignore audio errors
    }
  }

  public playPageTurn() {
    if (!this.ctx || !this.sfxGain) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.18);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1400, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
      src.start(now);
    } catch {
      // ignore audio errors
    }
  }

  public playPuzzleFeedback(success: boolean) {
    if (!this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = success ? [392, 493.88, 587.33, 783.99] : [210, 155];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = success ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.16, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.32);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.34);
    });
  }

  public playWhisper(worldPos?: SpatialVec3) {
    if (!this.ctx || !this.sfxGain || !this.canPlay('whisper', 1400)) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 1.1);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.linearRampToValueAtTime(950, now + 1.0);
    filter.Q.value = 6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

    src.connect(filter);
    filter.connect(gain);
    const panner = this.connectNode(gain, worldPos, 2.5, 24);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
      panner?.disconnect();
    };
    src.start(now);
  }

  public playHeartbeat(intensity: number) {
    if (!this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [0, 0.16].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 58 : 48, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.12);
      gain.gain.setValueAtTime(intensity * (idx === 0 ? 1 : 0.75), now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    });
  }

  public playScareSting() {
    if (!this.ctx || !this.sfxGain || !this.canPlay('scare_sting', 800)) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [138, 146, 415, 587].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.75, now + 0.8);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.9);
    });
  }

  public playEndingTheme(type: 'escape' | 'true_ending' | 'bad_ending') {
    this.setMusicState('GAME_OVER');
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const chord =
      type === 'bad_ending'
        ? [110, 116.54, 155.56]
        : type === 'true_ending'
          ? [220, 277.18, 329.63, 440]
          : [196, 233.08, 293.66];

    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'bad_ending' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.001, now + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.12, now + i * 0.12 + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 4.2);
      osc.connect(gain);
      gain.connect(this.musicGain!);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now + i * 0.12);
      osc.stop(now + 4.3);
    });
  }

  public dispose() {
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    if (this.thunderTimer) clearTimeout(this.thunderTimer);
    try {
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      this.suspicionOsc?.stop();
      this.chaseOsc?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.ambientStarted = false;
  }
}

export const soundEngine = new SoundEngine();
