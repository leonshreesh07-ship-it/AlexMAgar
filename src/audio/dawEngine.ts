import { InstrumentId, StepCell } from '../data/studioData';

export interface ChannelMixerState {
  volume: number; // 0..1
  pan: number;    // -1..1
  eqLow: number;  // -12..12 dB
  eqMid: number;  // -12..12 dB
  eqHigh: number; // -12..12 dB
  muted: boolean;
  soloed: boolean;
}

export interface AnalogMacros {
  cutoff: number;    // 300..12000 Hz
  resonance: number; // 0.5..10
  warmth: number;    // 0..1
  space: number;     // 0..1
  detune: number;    // 0..25 cents
}

export type MixerStateMap = Record<InstrumentId, ChannelMixerState>;

interface ChannelNodes {
  input: GainNode;
  lowEq: BiquadFilterNode;
  midEq: BiquadFilterNode;
  highEq: BiquadFilterNode;
  panner: StereoPannerNode;
  gain: GainNode;
  analyser: AnalyserNode;
  dataBuf: Uint8Array<ArrayBuffer>;
}

const INSTRUMENTS: InstrumentId[] = ['piano', 'bass', 'drums', 'guitar'];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = amount * 35;
  const samples = 256;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    if (k <= 0.01) {
      curve[i] = x;
    } else {
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
  }
  return curve;
}

export class DawAudioEngine {
  private ctx: AudioContext | null = null;
  private channels: Partial<Record<InstrumentId, ChannelNodes>> = {};
  private masterFilter: BiquadFilterNode | null = null;
  private warmthShaper: WaveShaperNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private masterBuf: Uint8Array<ArrayBuffer> | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isPlaying = false;
  private currentStep = 0;
  private nextNoteTime = 0;
  private timerId: number | null = null;

  private bpm = 82;
  private swing = 0.16;
  private masterVol = 0.85;
  private macros: AnalogMacros = {
    cutoff: 4200,
    resonance: 1.8,
    warmth: 0.45,
    space: 0.52,
    detune: 11,
  };
  private mixer: MixerStateMap = {
    piano: { volume: 0.82, pan: -0.15, eqLow: 0, eqMid: 1, eqHigh: 2, muted: false, soloed: false },
    bass: { volume: 0.88, pan: 0, eqLow: 3, eqMid: 0, eqHigh: -2, muted: false, soloed: false },
    drums: { volume: 0.86, pan: 0, eqLow: 2, eqMid: 0, eqHigh: 2, muted: false, soloed: false },
    guitar: { volume: 0.78, pan: 0.22, eqLow: -2, eqMid: 2, eqHigh: 2, muted: false, soloed: false },
  };
  private tracks: Record<InstrumentId, StepCell[]> = {
    piano: [],
    bass: [],
    drums: [],
    guitar: [],
  };

  private stepCallbacks: Set<(step: number) => void> = new Set();

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.buildGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private buildGraph(ctx: AudioContext) {
    // Shared white noise buffer for snare, hats, claps
    const len = ctx.sampleRate * 1.0;
    const nb = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = nb.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = nb;

    // Master bus
    const masterSum = ctx.createGain();
    this.masterFilter = ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = this.macros.cutoff;
    this.masterFilter.Q.value = this.macros.resonance;

    this.warmthShaper = ctx.createWaveShaper();
    this.warmthShaper.curve = makeDistortionCurve(this.macros.warmth);
    this.warmthShaper.oversample = '2x';

    // Stereo Space / Delay send
    this.delayNode = ctx.createDelay(1.0);
    this.delayNode.delayTime.value = 0.27;
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = 0.32;
    this.delayWet = ctx.createGain();
    this.delayWet.gain.value = this.macros.space * 0.34;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.16;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.masterVol;

    this.masterAnalyser = ctx.createAnalyser();
    this.masterAnalyser.fftSize = 256;
    this.masterAnalyser.smoothingTimeConstant = 0.78;
    this.masterBuf = new Uint8Array(new ArrayBuffer(this.masterAnalyser.frequencyBinCount));

    masterSum.connect(this.warmthShaper);
    this.warmthShaper.connect(this.masterFilter);
    this.masterFilter.connect(compressor);
    this.masterFilter.connect(this.delayNode);
    this.delayNode.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    this.delayNode.connect(this.delayWet);
    this.delayWet.connect(compressor);

    compressor.connect(this.masterGain);
    this.masterGain.connect(this.masterAnalyser);
    this.masterAnalyser.connect(ctx.destination);

    // Per-instrument channel strips
    for (const id of INSTRUMENTS) {
      const input = ctx.createGain();
      const lowEq = ctx.createBiquadFilter();
      lowEq.type = 'lowshelf';
      lowEq.frequency.value = 130;

      const midEq = ctx.createBiquadFilter();
      midEq.type = 'peaking';
      midEq.frequency.value = 1050;
      midEq.Q.value = 1.1;

      const highEq = ctx.createBiquadFilter();
      highEq.type = 'highshelf';
      highEq.frequency.value = 4600;

      const panner = ctx.createStereoPanner();
      const gain = ctx.createGain();

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.75;

      input.connect(lowEq);
      lowEq.connect(midEq);
      midEq.connect(highEq);
      highEq.connect(panner);
      panner.connect(gain);
      gain.connect(analyser);
      analyser.connect(masterSum);

      this.channels[id] = {
        input,
        lowEq,
        midEq,
        highEq,
        panner,
        gain,
        analyser,
        dataBuf: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
      };
    }

    this.applyMixerState();
  }

  public setTracks(tracks: Record<InstrumentId, StepCell[]>) {
    this.tracks = tracks;
  }

  public setTempo(bpm: number, swing: number) {
    this.bpm = Math.max(55, Math.min(180, bpm));
    this.swing = Math.max(0, Math.min(0.4, swing));
    if (this.delayNode && this.ctx) {
      const eighthNote = 60 / this.bpm / 2;
      this.delayNode.delayTime.setTargetAtTime(
        Math.min(0.65, eighthNote * 0.75),
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public setMacros(macros: AnalogMacros) {
    this.macros = macros;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterFilter?.frequency.setTargetAtTime(macros.cutoff, now, 0.03);
    this.masterFilter?.Q.setTargetAtTime(macros.resonance, now, 0.03);
    if (this.warmthShaper) {
      this.warmthShaper.curve = makeDistortionCurve(macros.warmth);
    }
    this.delayWet?.gain.setTargetAtTime(macros.space * 0.36, now, 0.03);
  }

  public setMasterVolume(vol: number) {
    this.masterVol = Math.max(0, Math.min(1.2, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVol, this.ctx.currentTime, 0.02);
    }
  }

  public setMixerState(next: MixerStateMap) {
    this.mixer = next;
    this.applyMixerState();
  }

  private applyMixerState() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const anySolo = INSTRUMENTS.some((id) => this.mixer[id].soloed);

    for (const id of INSTRUMENTS) {
      const ch = this.channels[id];
      const st = this.mixer[id];
      if (!ch || !st) continue;

      const audible = anySolo ? st.soloed && !st.muted : !st.muted;
      const targetGain = audible ? st.volume : 0;

      ch.gain.gain.setTargetAtTime(targetGain, now, 0.015);
      ch.panner.pan.setTargetAtTime(st.pan, now, 0.015);
      ch.lowEq.gain.setTargetAtTime(st.eqLow, now, 0.02);
      ch.midEq.gain.setTargetAtTime(st.eqMid, now, 0.02);
      ch.highEq.gain.setTargetAtTime(st.eqHigh, now, 0.02);
    }
  }

  public onStep(cb: (step: number) => void): () => void {
    this.stepCallbacks.add(cb);
    return () => {
      this.stepCallbacks.delete(cb);
    };
  }

  public start() {
    const ctx = this.ensureContext();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.04;
    this.timerId = window.setInterval(() => this.scheduler(), 24);
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.currentStep = 0;
    this.stepCallbacks.forEach((cb) => cb(-1));
  }

  private scheduler() {
    if (!this.ctx || !this.isPlaying) return;
    const lookahead = 0.11;
    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.currentStep, this.nextNoteTime);
      this.advanceStep();
    }
  }

  private advanceStep() {
    const sixteenth = 60 / this.bpm / 4;
    const isOdd = this.currentStep % 2 === 1;
    const swingOffset = isOdd ? -sixteenth * this.swing : sixteenth * this.swing;
    this.nextNoteTime += sixteenth + swingOffset;
    this.currentStep = (this.currentStep + 1) % 16;
  }

  private scheduleStep(step: number, time: number) {
    if (!this.ctx) return;
    const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
    window.setTimeout(() => {
      if (this.isPlaying) {
        this.stepCallbacks.forEach((cb) => cb(step));
      }
    }, delayMs);

    for (const inst of INSTRUMENTS) {
      const cell = this.tracks[inst]?.[step];
      if (!cell || !cell.active) continue;

      if (inst === 'drums') {
        this.triggerDrum(cell.drum || 'hat', time, cell.velocity);
      } else if (cell.notes && cell.notes.length > 0) {
        for (let i = 0; i < cell.notes.length; i++) {
          const strumOffset = inst === 'guitar' ? i * 0.014 : 0;
          this.triggerInstrumentNote(inst, cell.notes[i], time + strumOffset, cell.velocity);
        }
      }
    }
  }

  public triggerLiveKey(inst: InstrumentId, midiOrDrum: number | string) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime + 0.005;
    if (inst === 'drums') {
      this.triggerDrum(String(midiOrDrum), now, 0.92);
    } else {
      this.triggerInstrumentNote(inst, Number(midiOrDrum), now, 0.88);
    }
  }

  private triggerInstrumentNote(
    inst: 'piano' | 'bass' | 'guitar',
    midi: number,
    time: number,
    velocity: number
  ) {
    if (!this.ctx) return;
    const ch = this.channels[inst];
    if (!ch) return;

    const ctx = this.ctx;
    const freq = midiToFreq(midi);
    const detuneCents = this.macros.detune;

    if (inst === 'piano') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, time);
      osc2.detune.setValueAtTime(detuneCents, time);

      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.24;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800 + velocity * 1800, time);
      filter.frequency.exponentialRampToValueAtTime(900, time + 0.45);

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.22 * velocity, time + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0008, time + 0.72);

      osc1.connect(filter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(env);
      env.connect(ch.input);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + 0.75);
      osc2.stop(time + 0.75);
    } else if (inst === 'bass') {
      const subOsc = ctx.createOscillator();
      const sawOsc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(freq, time);
      sawOsc.type = 'sawtooth';
      sawOsc.frequency.setValueAtTime(freq, time);
      sawOsc.detune.setValueAtTime(detuneCents * 0.4, time);

      const sawGain = ctx.createGain();
      sawGain.gain.value = 0.36;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750 * velocity + 220, time);
      filter.frequency.exponentialRampToValueAtTime(160, time + 0.28);
      filter.Q.value = 2.2;

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.42 * velocity, time + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.42);

      subOsc.connect(env);
      sawOsc.connect(sawGain);
      sawGain.connect(filter);
      filter.connect(env);
      env.connect(ch.input);

      subOsc.start(time);
      sawOsc.start(time);
      subOsc.stop(time + 0.45);
      sawOsc.stop(time + 0.45);
    } else if (inst === 'guitar') {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      oscA.type = 'sawtooth';
      oscA.frequency.setValueAtTime(freq, time);
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(freq, time);
      oscB.detune.setValueAtTime(detuneCents * 0.8, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3400, time);
      filter.frequency.exponentialRampToValueAtTime(620, time + 0.26);
      filter.Q.value = 1.6;

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.24 * velocity, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0008, time + 0.48);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(env);
      env.connect(ch.input);

      oscA.start(time);
      oscB.start(time);
      oscA.stop(time + 0.5);
      oscB.stop(time + 0.5);
    }
  }

  private triggerDrum(hit: string, time: number, velocity: number) {
    if (!this.ctx) return;
    const ch = this.channels.drums;
    if (!ch) return;

    const parts = hit.split('+');
    for (const part of parts) {
      if (part === 'kick') this.playKick(time, velocity, ch.input);
      else if (part === 'snare') this.playSnare(time, velocity, ch.input);
      else if (part === 'hat') this.playHat(time, velocity, ch.input);
      else if (part === 'clap') this.playClap(time, velocity, ch.input);
    }
  }

  private playKick(time: number, velocity: number, dest: AudioNode) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.095);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.75 * velocity, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

    osc.connect(env);
    env.connect(dest);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  private playSnare(time: number, velocity: number, dest: AudioNode) {
    if (!this.ctx || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1100;
    const nEnv = this.ctx.createGain();
    nEnv.gain.setValueAtTime(0.38 * velocity, time);
    nEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    noise.connect(hp);
    hp.connect(nEnv);
    nEnv.connect(dest);
    noise.start(time);
    noise.stop(time + 0.18);

    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, time);
    body.frequency.exponentialRampToValueAtTime(110, time + 0.08);
    const bEnv = this.ctx.createGain();
    bEnv.gain.setValueAtTime(0.32 * velocity, time);
    bEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
    body.connect(bEnv);
    bEnv.connect(dest);
    body.start(time);
    body.stop(time + 0.12);
  }

  private playHat(time: number, velocity: number, dest: AudioNode) {
    if (!this.ctx || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6800;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.18 * velocity, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
    noise.connect(hp);
    hp.connect(env);
    env.connect(dest);
    noise.start(time);
    noise.stop(time + 0.065);
  }

  private playClap(time: number, velocity: number, dest: AudioNode) {
    if (!this.ctx || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1650;
    bp.Q.value = 1.4;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.34 * velocity, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.21);
    noise.connect(bp);
    bp.connect(env);
    env.connect(dest);
    noise.start(time);
    noise.stop(time + 0.22);
  }

  public getMeterLevels(): Record<InstrumentId | 'master', number> {
    const out: Record<InstrumentId | 'master', number> = {
      piano: 0,
      bass: 0,
      drums: 0,
      guitar: 0,
      master: 0,
    };
    if (!this.ctx) return out;

    for (const id of INSTRUMENTS) {
      const ch = this.channels[id];
      if (!ch) continue;
      ch.analyser.getByteTimeDomainData(ch.dataBuf);
      let peak = 0;
      for (let i = 0; i < ch.dataBuf.length; i++) {
        const v = Math.abs(ch.dataBuf[i] - 128) / 128;
        if (v > peak) peak = v;
      }
      out[id] = Math.min(1, peak * 2.4);
    }

    if (this.masterAnalyser && this.masterBuf) {
      this.masterAnalyser.getByteTimeDomainData(this.masterBuf);
      let peak = 0;
      for (let i = 0; i < this.masterBuf.length; i++) {
        const v = Math.abs(this.masterBuf[i] - 128) / 128;
        if (v > peak) peak = v;
      }
      out.master = Math.min(1, peak * 2.2);
    }

    return out;
  }

  public getMasterEnergy(): number {
    if (!this.masterAnalyser || !this.masterBuf || !this.isPlaying) return 0;
    this.masterAnalyser.getByteFrequencyData(this.masterBuf);
    let sum = 0;
    const count = Math.min(24, this.masterBuf.length);
    for (let i = 0; i < count; i++) sum += this.masterBuf[i];
    return Math.min(1, sum / (count * 165));
  }

  public getSpectrumAndWave(): {
    spectrum: Uint8Array;
    wave: Uint8Array;
  } | null {
    if (!this.masterAnalyser || !this.masterBuf) return null;
    const spectrum = new Uint8Array(this.masterAnalyser.frequencyBinCount);
    const wave = new Uint8Array(this.masterAnalyser.frequencyBinCount);
    this.masterAnalyser.getByteFrequencyData(spectrum);
    this.masterAnalyser.getByteTimeDomainData(wave);
    return { spectrum, wave };
  }

  public dispose() {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const dawEngine = new DawAudioEngine();
