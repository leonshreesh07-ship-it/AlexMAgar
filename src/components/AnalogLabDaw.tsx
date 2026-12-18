import { useEffect, useRef, useState } from 'react';
import {
  GENRE_PRESETS,
  INSTRUMENT_META,
  InstrumentId,
  Language,
  StepCell,
  UI_COPY,
  WorldId,
} from '../data/studioData';
import {
  AnalogMacros,
  dawEngine,
  MixerStateMap,
} from '../audio/dawEngine';

interface AnalogLabDawProps {
  lang: Language;
  onSyncWorld?: (world: WorldId) => void;
  externalPlaySignal?: number;
}

const INSTRUMENTS: InstrumentId[] = ['piano', 'bass', 'drums', 'guitar'];

const LIVE_KEYS: { label: string; midi: number; isSharp?: boolean }[] = [
  { label: 'C', midi: 60 },
  { label: 'C#', midi: 61, isSharp: true },
  { label: 'D', midi: 62 },
  { label: 'D#', midi: 63, isSharp: true },
  { label: 'E', midi: 64 },
  { label: 'F', midi: 65 },
  { label: 'F#', midi: 66, isSharp: true },
  { label: 'G', midi: 67 },
  { label: 'G#', midi: 68, isSharp: true },
  { label: 'A', midi: 69 },
  { label: 'A#', midi: 70, isSharp: true },
  { label: 'B', midi: 71 },
  { label: 'C5', midi: 72 },
];

const DRUM_PADS: { label: string; hit: string }[] = [
  { label: 'Kick', hit: 'kick' },
  { label: 'Snare', hit: 'snare' },
  { label: 'Hi-Hat', hit: 'hat' },
  { label: 'Clap', hit: 'clap' },
];

const STORAGE_KEY = 'alex_shreesh_daw_v1';

function cloneTracks(
  src: Record<InstrumentId, StepCell[]>
): Record<InstrumentId, StepCell[]> {
  return {
    piano: src.piano.map((c) => ({ ...c, notes: c.notes ? [...c.notes] : [] })),
    bass: src.bass.map((c) => ({ ...c, notes: c.notes ? [...c.notes] : [] })),
    drums: src.drums.map((c) => ({ ...c })),
    guitar: src.guitar.map((c) => ({ ...c, notes: c.notes ? [...c.notes] : [] })),
  };
}

function gainToDb(val: number): string {
  if (val <= 0.01) return '-∞ dB';
  const db = 20 * Math.log10(val);
  return `${db >= 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

export default function AnalogLabDaw({
  lang,
  onSyncWorld,
  externalPlaySignal,
}: AnalogLabDawProps) {
  const t = UI_COPY[lang];

  const [presetIdx, setPresetIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number>(-1);
  const [bpm, setBpm] = useState<number>(GENRE_PRESETS[0].bpm);
  const [swing, setSwing] = useState<number>(GENRE_PRESETS[0].swing);
  const [macros, setMacros] = useState<AnalogMacros>(GENRE_PRESETS[0].macros);
  const [tracks, setTracks] = useState<Record<InstrumentId, StepCell[]>>(() =>
    cloneTracks(GENRE_PRESETS[0].tracks)
  );
  const [mixer, setMixer] = useState<MixerStateMap>({
    piano: { volume: 0.82, pan: -0.15, eqLow: 0, eqMid: 1, eqHigh: 2, muted: false, soloed: false },
    bass: { volume: 0.88, pan: 0, eqLow: 3, eqMid: 0, eqHigh: -2, muted: false, soloed: false },
    drums: { volume: 0.86, pan: 0, eqLow: 2, eqMid: 0, eqHigh: 2, muted: false, soloed: false },
    guitar: { volume: 0.78, pan: 0.22, eqLow: -2, eqMid: 2, eqHigh: 2, muted: false, soloed: false },
  });
  const [masterVolume, setMasterVolume] = useState<number>(0.85);
  const [liveInstrument, setLiveInstrument] = useState<InstrumentId>('piano');
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [meters, setMeters] = useState<Record<InstrumentId | 'master', number>>({
    piano: 0,
    bass: 0,
    drums: 0,
    guitar: 0,
    master: 0,
  });

  const analyzerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  // Restore saved mix from localStorage on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          presetIdx?: number;
          bpm?: number;
          swing?: number;
          macros?: AnalogMacros;
          tracks?: Record<InstrumentId, StepCell[]>;
          mixer?: MixerStateMap;
          masterVolume?: number;
        };
        if (typeof parsed.presetIdx === 'number' && GENRE_PRESETS[parsed.presetIdx]) {
          setPresetIdx(parsed.presetIdx);
        }
        if (typeof parsed.bpm === 'number') setBpm(parsed.bpm);
        if (typeof parsed.swing === 'number') setSwing(parsed.swing);
        if (parsed.macros) setMacros(parsed.macros);
        if (parsed.tracks) setTracks(parsed.tracks);
        if (parsed.mixer) setMixer(parsed.mixer);
        if (typeof parsed.masterVolume === 'number') setMasterVolume(parsed.masterVolume);
      }
    } catch {
      // Ignore corrupt storage
    }
  }, []);

  // Push tracks, tempo, macros, and mixer to dawEngine
  useEffect(() => {
    dawEngine.setTracks(tracks);
  }, [tracks]);

  useEffect(() => {
    dawEngine.setTempo(bpm, swing);
  }, [bpm, swing]);

  useEffect(() => {
    dawEngine.setMacros(macros);
  }, [macros]);

  useEffect(() => {
    dawEngine.setMixerState(mixer);
  }, [mixer]);

  useEffect(() => {
    dawEngine.setMasterVolume(masterVolume);
  }, [masterVolume]);

  useEffect(() => {
    const unsub = dawEngine.onStep((step) => {
      setCurrentStep(step);
    });
    return () => {
      unsub();
      dawEngine.stop();
    };
  }, []);

  useEffect(() => {
    if (externalPlaySignal && externalPlaySignal > 0 && !isPlaying) {
      dawEngine.start();
      setIsPlaying(true);
    }
  }, [externalPlaySignal, isPlaying]);

  // Meter + Spectrum Canvas loop
  useEffect(() => {
    let rafId = 0;
    const draw = () => {
      const m = dawEngine.getMeterLevels();
      setMeters(m);

      const canvas = analyzerCanvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.floor(canvas.clientWidth * dpr);
        const h = Math.floor(canvas.clientHeight * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        if (ctx && w > 0 && h > 0) {
          ctx.clearRect(0, 0, w, h);
          const styles = getComputedStyle(document.documentElement);
          const accent = styles.getPropertyValue('--accent').trim() || '#3d5740';
          const border = styles.getPropertyValue('--border-strong').trim() || 'rgba(128,128,128,0.28)';

          const data = dawEngine.getSpectrumAndWave();
          if (data && isPlaying) {
            const bars = 32;
            const step = Math.max(1, Math.floor(data.spectrum.length / bars));
            const barW = w / bars;
            ctx.fillStyle = accent;
            for (let i = 0; i < bars; i++) {
              const val = data.spectrum[i * step] / 255;
              const barH = Math.max(2 * dpr, val * (h * 0.72));
              ctx.globalAlpha = 0.35 + val * 0.55;
              ctx.fillRect(i * barW + 2, h - barH, Math.max(2, barW - 4), barH);
            }

            // Oscilloscope line
            ctx.globalAlpha = 0.92;
            ctx.strokeStyle = accent;
            ctx.lineWidth = Math.max(1.5, 1.4 * dpr);
            ctx.beginPath();
            const len = data.wave.length;
            for (let i = 0; i < len; i++) {
              const x = (i / (len - 1)) * w;
              const y = ((data.wave[i] - 128) / 128) * (h * 0.34) + h * 0.45;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.globalAlpha = 1;
          } else {
            // Idle flat baseline
            ctx.strokeStyle = border;
            ctx.lineWidth = Math.max(1, dpr);
            ctx.beginPath();
            ctx.moveTo(0, h * 0.5);
            ctx.lineTo(w, h * 0.5);
            ctx.stroke();
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const togglePlay = () => {
    if (isPlaying) {
      dawEngine.stop();
      setIsPlaying(false);
    } else {
      dawEngine.start();
      setIsPlaying(true);
    }
  };

  const selectPreset = (idx: number) => {
    const preset = GENRE_PRESETS[idx];
    if (!preset) return;
    setPresetIdx(idx);
    setBpm(preset.bpm);
    setSwing(preset.swing);
    setMacros({ ...preset.macros });
    setTracks(cloneTracks(preset.tracks));
    if (onSyncWorld) {
      onSyncWorld(preset.world);
    }
  };

  const toggleStep = (inst: InstrumentId, step: number) => {
    setTracks((prev) => {
      const next = cloneTracks(prev);
      const cell = next[inst][step];
      if (cell.active) {
        next[inst][step] = { ...cell, active: false };
      } else {
        // Re-enable using preset default note or smart fallback note
        const presetCell = GENRE_PRESETS[presetIdx].tracks[inst][step];
        if (inst === 'drums') {
          next[inst][step] = {
            active: true,
            drum: presetCell?.drum || (step % 4 === 0 ? 'kick' : step % 4 === 2 ? 'hat' : 'snare'),
            velocity: 0.85,
          };
        } else {
          const fallbackMidi =
            inst === 'bass'
              ? [41]
              : inst === 'guitar'
                ? [65]
                : [53, 56, 60];
          next[inst][step] = {
            active: true,
            notes: presetCell?.notes && presetCell.notes.length > 0 ? [...presetCell.notes] : fallbackMidi,
            velocity: 0.82,
          };
        }
      }
      return next;
    });
  };

  const clearTrack = (inst: InstrumentId) => {
    setTracks((prev) => {
      const next = cloneTracks(prev);
      next[inst] = next[inst].map((c) => ({ ...c, active: false }));
      return next;
    });
  };

  const randomizeTrack = (inst: InstrumentId) => {
    const scale = [53, 55, 56, 58, 60, 63, 65, 67];
    const drums = ['kick', 'hat', 'snare', 'kick+hat', 'clap'] as const;
    setTracks((prev) => {
      const next = cloneTracks(prev);
      next[inst] = next[inst].map((_, idx) => {
        const active = inst === 'drums' ? idx % 2 === 0 || Math.random() > 0.55 : Math.random() > 0.52;
        if (!active) return { active: false, notes: [], drum: '', velocity: 0.78 };
        if (inst === 'drums') {
          return {
            active: true,
            drum: idx % 4 === 0 ? 'kick+hat' : drums[Math.floor(Math.random() * drums.length)],
            velocity: 0.78 + Math.random() * 0.2,
          };
        }
        const root = scale[Math.floor(Math.random() * scale.length)];
        const notes =
          inst === 'bass'
            ? [root - 12]
            : inst === 'piano'
              ? [root, root + 3, root + 7]
              : [root + 12];
        return { active: true, notes, velocity: 0.78 };
      });
      return next;
    });
  };

  const updateChannel = (
    inst: InstrumentId,
    patch: Partial<MixerStateMap[InstrumentId]>
  ) => {
    setMixer((prev) => ({
      ...prev,
      [inst]: { ...prev[inst], ...patch },
    }));
  };

  const saveSession = () => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          presetIdx,
          bpm,
          swing,
          macros,
          tracks,
          mixer,
          masterVolume,
        })
      );
      setSavedNotice(true);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => setSavedNotice(false), 1800);
    } catch {
      // Ignore storage quota errors
    }
  };

  const resetPreset = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    selectPreset(presetIdx);
  };

  const activePreset = GENRE_PRESETS[presetIdx];

  return (
    <section id="analog-lab" className="daw-section">
      <div className="container">
        <div className="daw-header-row">
          <div>
            <p className="eyebrow-meta">
              Analog Lab · 5 Genres · 4-Instrument Mixing Console
            </p>
            <h2 className="section-title">{t.dawSectionTitle}</h2>
            <p className="section-sub">{t.dawSectionSub}</p>
          </div>
          <div className="daw-session-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetPreset}>
              {lang === 'en' ? 'Reset Preset' : 'प्रिसेट रिसेट'}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={saveSession}>
              {savedNotice
                ? lang === 'en'
                  ? 'Mix Saved'
                  : 'मिक्स सेभ भयो'
                : lang === 'en'
                  ? 'Save Mix'
                  : 'मिक्स सेभ'}
            </button>
          </div>
        </div>

        {/* 5 Separate Multi-Instrument Genre Sessions */}
        <div
          className="preset-grid"
          role="tablist"
          aria-label="5 Analog Lab genre presets"
        >
          {GENRE_PRESETS.map((preset, idx) => {
            const active = presetIdx === idx;
            return (
              <button
                key={preset.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`preset-card${active ? ' is-active' : ''}`}
                onClick={() => selectPreset(idx)}
              >
                <div className="preset-card-top">
                  <span className="preset-num">{preset.index}</span>
                  <span className="preset-meta">
                    {preset.bpm} BPM · {preset.keyLabel}
                  </span>
                </div>
                <div className="preset-name">{preset.name[lang]}</div>
                <div className="preset-sub">{preset.subtitle[lang]}</div>
              </button>
            );
          })}
        </div>

        {/* Unified Workstation Shell */}
        <div className="daw-rack">
          {/* Transport + Live Spectrum */}
          <div className="daw-transport-bar">
            <div className="transport-left">
              <button
                type="button"
                className={`btn ${isPlaying ? 'btn-ghost' : 'btn-primary'} transport-play-btn`}
                onClick={togglePlay}
                aria-label={isPlaying ? 'Stop playback' : 'Play 4-instrument session'}
              >
                {isPlaying ? (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <rect x="6" y="5" width="4" height="14" rx="1" />
                      <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                    <span>{lang === 'en' ? 'Stop' : 'रोक्नुहोस्'}</span>
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <polygon points="6,4 20,12 6,20" />
                    </svg>
                    <span>{lang === 'en' ? 'Play Ensemble' : 'एकसाथ बजाउनुहोस्'}</span>
                  </>
                )}
              </button>

              <div className="transport-readout">
                <span className="mono-val">{activePreset.index} · {activePreset.keyLabel}</span>
                <span className="transport-step-readout">
                  Step {currentStep >= 0 ? String(currentStep + 1).padStart(2, '0') : '--'}/16
                </span>
              </div>
            </div>

            <div className="transport-controls">
              <label className="slider-control">
                <span>BPM <strong className="mono-val">{bpm}</strong></span>
                <input
                  type="range"
                  min={60}
                  max={165}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                />
              </label>

              <label className="slider-control">
                <span>Swing <strong className="mono-val">{Math.round(swing * 100)}%</strong></span>
                <input
                  type="range"
                  min={0}
                  max={35}
                  value={Math.round(swing * 100)}
                  onChange={(e) => setSwing(Number(e.target.value) / 100)}
                />
              </label>
            </div>

            <div className="spectrum-box">
              <canvas
                ref={analyzerCanvasRef}
                className="spectrum-canvas"
                aria-label="Live audio spectrum and oscilloscope"
              />
            </div>
          </div>

          {/* Analog Lab Synth Macro Rack + Live Keyboard */}
          <div className="analog-lab-panel">
            <div className="analog-macros">
              <div className="panel-heading-row">
                <h3 className="panel-heading">
                  {lang === 'en' ? 'Analog Lab Synth Engine' : 'एनालग ल्याब सिन्थ'}
                </h3>
                <span className="panel-meta">Filter · Saturation · Space · Chorus</span>
              </div>

              <div className="macro-grid">
                <label className="macro-dial">
                  <div className="macro-head">
                    <span>Cutoff</span>
                    <span className="mono-val">{Math.round(macros.cutoff)} Hz</span>
                  </div>
                  <input
                    type="range"
                    min={350}
                    max={11000}
                    step={50}
                    value={macros.cutoff}
                    onChange={(e) =>
                      setMacros((p) => ({ ...p, cutoff: Number(e.target.value) }))
                    }
                  />
                </label>

                <label className="macro-dial">
                  <div className="macro-head">
                    <span>Resonance</span>
                    <span className="mono-val">{macros.resonance.toFixed(1)} Q</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={9}
                    step={0.1}
                    value={macros.resonance}
                    onChange={(e) =>
                      setMacros((p) => ({ ...p, resonance: Number(e.target.value) }))
                    }
                  />
                </label>

                <label className="macro-dial">
                  <div className="macro-head">
                    <span>Analog Drive</span>
                    <span className="mono-val">{Math.round(macros.warmth * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(macros.warmth * 100)}
                    onChange={(e) =>
                      setMacros((p) => ({ ...p, warmth: Number(e.target.value) / 100 }))
                    }
                  />
                </label>

                <label className="macro-dial">
                  <div className="macro-head">
                    <span>Space Delay</span>
                    <span className="mono-val">{Math.round(macros.space * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(macros.space * 100)}
                    onChange={(e) =>
                      setMacros((p) => ({ ...p, space: Number(e.target.value) / 100 }))
                    }
                  />
                </label>

                <label className="macro-dial">
                  <div className="macro-head">
                    <span>Tape Detune</span>
                    <span className="mono-val">{macros.detune} ct</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    value={macros.detune}
                    onChange={(e) =>
                      setMacros((p) => ({ ...p, detune: Number(e.target.value) }))
                    }
                  />
                </label>
              </div>
            </div>

            {/* Live Playable Keys & Drum Pads */}
            <div className="live-keys-box">
              <div className="panel-heading-row">
                <h3 className="panel-heading">
                  {lang === 'en' ? 'Live Instrument Pad' : 'लाइभ वाद्ययन्त्र किबोर्ड'}
                </h3>
                <div className="segmented-mini" role="tablist" aria-label="Live instrument selector">
                  {INSTRUMENTS.map((inst) => (
                    <button
                      key={inst}
                      type="button"
                      role="tab"
                      aria-selected={liveInstrument === inst}
                      className={`mini-tab${liveInstrument === inst ? ' is-active' : ''}`}
                      onClick={() => setLiveInstrument(inst)}
                    >
                      {INSTRUMENT_META[inst].label[lang]}
                    </button>
                  ))}
                </div>
              </div>

              {liveInstrument === 'drums' ? (
                <div className="drum-pad-row">
                  {DRUM_PADS.map((pad) => (
                    <button
                      key={pad.hit}
                      type="button"
                      className="drum-pad-btn"
                      onPointerDown={() => dawEngine.triggerLiveKey('drums', pad.hit)}
                    >
                      {pad.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="piano-keys-row" role="group" aria-label="Live synthesizer keys">
                  {LIVE_KEYS.map((key) => {
                    const octaveShift = liveInstrument === 'bass' ? -24 : 0;
                    return (
                      <button
                        key={key.label}
                        type="button"
                        className={`synth-key${key.isSharp ? ' is-sharp' : ''}`}
                        onPointerDown={() =>
                          dawEngine.triggerLiveKey(liveInstrument, key.midi + octaveShift)
                        }
                      >
                        <span>{key.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 16-Step Multi-Track DAW Sequencer */}
          <div className="sequencer-panel">
            <div className="panel-heading-row">
              <h3 className="panel-heading">
                {lang === 'en'
                  ? '16-Step DAW Sequencer (Piano · Bass · Drums · Guitar)'
                  : '१६-स्टेप DAW सिक्वेन्सर (पियानो · बास · ड्रम्स · गिटार)'}
              </h3>
              <span className="panel-meta">Click steps to compose in real time</span>
            </div>

            <div className="sequencer-grid-wrap">
              {INSTRUMENTS.map((inst) => {
                const meta = INSTRUMENT_META[inst];
                const steps = tracks[inst];
                return (
                  <div key={inst} className="seq-row">
                    <div className="seq-track-head">
                      <span
                        className="track-color-bar"
                        style={{ backgroundColor: meta.color }}
                      />
                      <div className="seq-track-labels">
                        <span className="seq-track-name">{meta.label[lang]}</span>
                        <span className="seq-track-short">{meta.short}</span>
                      </div>
                      <div className="seq-track-actions">
                        <button
                          type="button"
                          className="tiny-action-btn"
                          onClick={() => randomizeTrack(inst)}
                          title="Generate variation"
                        >
                          Var
                        </button>
                        <button
                          type="button"
                          className="tiny-action-btn"
                          onClick={() => clearTrack(inst)}
                          title="Clear track"
                        >
                          Clr
                        </button>
                      </div>
                    </div>

                    <div className="seq-steps">
                      {steps.map((cell, stepIdx) => {
                        const isHead = currentStep === stepIdx;
                        const isBeatStart = stepIdx % 4 === 0;
                        return (
                          <button
                            key={stepIdx}
                            type="button"
                            className={`seq-pad${cell.active ? ' is-on' : ''}${
                              isHead ? ' is-playhead' : ''
                            }${isBeatStart ? ' is-beat' : ''}`}
                            style={
                              cell.active
                                ? {
                                    backgroundColor: meta.color,
                                    borderColor: meta.color,
                                  }
                                : undefined
                            }
                            aria-label={`${meta.label.en} step ${stepIdx + 1} ${
                              cell.active ? 'active' : 'off'
                            }`}
                            aria-pressed={cell.active}
                            onClick={() => toggleStep(inst, stepIdx)}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pro Mixing Console: 4 Channels + Master Bus */}
          <div className="mixing-console">
            <div className="panel-heading-row">
              <h3 className="panel-heading">
                {lang === 'en' ? 'Pro Mixing Console' : 'प्रो मिक्सिङ कन्सोल'}
              </h3>
              <span className="panel-meta">
                3-Band EQ · Pan · Mute / Solo · Real-Time VU Meters
              </span>
            </div>

            <div className="console-strips">
              {INSTRUMENTS.map((inst) => {
                const ch = mixer[inst];
                const meta = INSTRUMENT_META[inst];
                const levelPct = Math.round(meters[inst] * 100);
                return (
                  <div key={inst} className="channel-strip">
                    <div className="strip-header">
                      <span
                        className="strip-badge"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="strip-name">{meta.label[lang]}</span>
                      <span className="strip-db">{gainToDb(ch.volume)}</span>
                    </div>

                    <div className="strip-eq">
                      <label className="eq-row">
                        <span>HI</span>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={1}
                          value={ch.eqHigh}
                          onChange={(e) =>
                            updateChannel(inst, { eqHigh: Number(e.target.value) })
                          }
                        />
                        <span className="mono-val">{ch.eqHigh > 0 ? `+${ch.eqHigh}` : ch.eqHigh}</span>
                      </label>
                      <label className="eq-row">
                        <span>MID</span>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={1}
                          value={ch.eqMid}
                          onChange={(e) =>
                            updateChannel(inst, { eqMid: Number(e.target.value) })
                          }
                        />
                        <span className="mono-val">{ch.eqMid > 0 ? `+${ch.eqMid}` : ch.eqMid}</span>
                      </label>
                      <label className="eq-row">
                        <span>LOW</span>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={1}
                          value={ch.eqLow}
                          onChange={(e) =>
                            updateChannel(inst, { eqLow: Number(e.target.value) })
                          }
                        />
                        <span className="mono-val">{ch.eqLow > 0 ? `+${ch.eqLow}` : ch.eqLow}</span>
                      </label>
                    </div>

                    <label className="pan-row">
                      <span>PAN</span>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={Math.round(ch.pan * 100)}
                        onChange={(e) =>
                          updateChannel(inst, { pan: Number(e.target.value) / 100 })
                        }
                      />
                      <span className="mono-val">
                        {Math.abs(ch.pan) < 0.05
                          ? 'C'
                          : ch.pan < 0
                            ? `L${Math.round(Math.abs(ch.pan) * 100)}`
                            : `R${Math.round(ch.pan * 100)}`}
                      </span>
                    </label>

                    <div className="fader-meter-row">
                      <div className="vu-track" aria-hidden="true">
                        <div
                          className="vu-fill"
                          style={{
                            height: `${levelPct}%`,
                            backgroundColor: meta.color,
                          }}
                        />
                      </div>
                      <label className="fader-label">
                        <span className="sr-only">{meta.label.en} Volume</span>
                        <input
                          type="range"
                          className="fader-range"
                          min={0}
                          max={100}
                          value={Math.round(ch.volume * 100)}
                          onChange={(e) =>
                            updateChannel(inst, { volume: Number(e.target.value) / 100 })
                          }
                        />
                      </label>
                    </div>

                    <div className="strip-ms-row">
                      <button
                        type="button"
                        className={`ms-btn ms-mute${ch.muted ? ' is-active' : ''}`}
                        onClick={() => updateChannel(inst, { muted: !ch.muted })}
                        aria-pressed={ch.muted}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        className={`ms-btn ms-solo${ch.soloed ? ' is-active' : ''}`}
                        onClick={() => updateChannel(inst, { soloed: !ch.soloed })}
                        aria-pressed={ch.soloed}
                      >
                        S
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Master Bus Strip */}
              <div className="channel-strip channel-master">
                <div className="strip-header">
                  <span className="strip-badge master-badge" />
                  <span className="strip-name">Master Bus</span>
                  <span className="strip-db">{gainToDb(masterVolume)}</span>
                </div>

                <div className="master-summary">
                  <div>
                    <span className="master-meta-key">Preset</span>
                    <span className="master-meta-val">{activePreset.index}</span>
                  </div>
                  <div>
                    <span className="master-meta-key">Tempo</span>
                    <span className="master-meta-val">{bpm} BPM</span>
                  </div>
                  <div>
                    <span className="master-meta-key">Engine</span>
                    <span className="master-meta-val">WebAudio 48k</span>
                  </div>
                </div>

                <div className="fader-meter-row">
                  <div className="vu-track" aria-hidden="true">
                    <div
                      className="vu-fill master-vu"
                      style={{ height: `${Math.round(meters.master * 100)}%` }}
                    />
                  </div>
                  <label className="fader-label">
                    <span className="sr-only">Master Bus Volume</span>
                    <input
                      type="range"
                      className="fader-range"
                      min={0}
                      max={120}
                      value={Math.round(masterVolume * 100)}
                      onChange={(e) => setMasterVolume(Number(e.target.value) / 100)}
                    />
                  </label>
                </div>

                <button
                  type="button"
                  className={`btn btn-sm ${isPlaying ? 'btn-ghost' : 'btn-primary'}`}
                  onClick={togglePlay}
                >
                  {isPlaying ? 'Stop Bus' : 'Play Bus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
