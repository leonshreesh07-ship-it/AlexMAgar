import { FormEvent, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { dawEngine } from './audio/dawEngine';
import AnalogLabDaw from './components/AnalogLabDaw';
import VfxLightboxModal from './components/VfxLightboxModal';
import {
  AspectMode,
  Language,
  MEDIA_SCENES,
  ThemeMode,
  UI_COPY,
  WORLD_THEMES,
  WorldId,
} from './data/studioData';
import { initHeroCanvas } from './webgl/heroCanvas';
import { initSpecsCanvas } from './webgl/specsCanvas';
import { initVfxOverlayCanvas } from './webgl/vfxOverlayCanvas';

gsap.registerPlugin(ScrollTrigger);

const ASPECT_OPTIONS: { id: AspectMode; label: string }[] = [
  { id: '16/9', label: '16:9 Cinema' },
  { id: '4/3', label: '4:3 Studio' },
  { id: '1/1', label: '1:1 Cover' },
  { id: '9/16', label: '9:16 Reel' },
];

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [world, setWorld] = useState<WorldId>('alpine');
  const [lang, setLang] = useState<Language>('en');
  const [heroPhotoIdx, setHeroPhotoIdx] = useState<number>(0);

  const [activeStage, setActiveStage] = useState<number>(0);
  const [autoReel, setAutoReel] = useState<boolean>(true);
  const [captionBlur, setCaptionBlur] = useState<boolean>(false);

  const [compareIdx, setCompareIdx] = useState<number>(1);
  const [splitPct, setSplitPct] = useState<number>(50);
  const [splitAnimate, setSplitAnimate] = useState<boolean>(false);

  const [gallerySlideIdx, setGallerySlideIdx] = useState<number>(3);
  const [aspectMode, setAspectMode] = useState<AspectMode>('16/9');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [emailCopied, setEmailCopied] = useState<boolean>(false);
  const [inquirySent, setInquirySent] = useState<boolean>(false);
  const [contactName, setContactName] = useState<string>('');
  const [contactEmail, setContactEmail] = useState<string>('');
  const [contactNotes, setContactNotes] = useState<string>('');
  const [playSignal, setPlaySignal] = useState<number>(0);

  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const specsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const vfxStageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroStageRef = useRef<HTMLDivElement | null>(null);
  const tiltWrapRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const showcaseRef = useRef<HTMLElement | null>(null);
  const frameRefs = useRef<(HTMLElement | null)[]>([]);
  const bentoGridRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const stageIdxRef = useRef<number>(0);
  const stageTimerRef = useRef<number | null>(null);

  const t = UI_COPY[lang];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-world', world);
  }, [world]);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const getEnergy = () => dawEngine.getMasterEnergy();
    const cleanupHeroGl = initHeroCanvas(heroCanvasRef.current, getEnergy);
    const cleanupSpecsGl = initSpecsCanvas(specsCanvasRef.current, getEnergy);
    const cleanupVfxOverlay = initVfxOverlayCanvas(
      vfxStageCanvasRef.current,
      () => MEDIA_SCENES[stageIdxRef.current]?.vfxStyle ?? 'acoustic-pulse',
      getEnergy
    );

    let lenis: InstanceType<typeof Lenis> | null = null;
    let lenisTicker: ((time: number) => void) | null = null;
    if (!prefersReduced) {
      lenis = new Lenis({
        duration: 1.05,
        easing: (tVal: number) => Math.min(1, 1.001 - Math.pow(2, -10 * tVal)),
        smoothWheel: true,
      });
      lenis.on('scroll', ScrollTrigger.update);
      lenisTicker = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(lenisTicker);
      gsap.ticker.lagSmoothing(0);
    }

    let targetRotX = 0;
    let targetRotY = 0;
    let curRotX = 0;
    let curRotY = 0;
    let velX = 0;
    let velY = 0;
    let tiltTicker: (() => void) | null = null;

    const heroStage = heroStageRef.current;
    const onHeroMove = (e: PointerEvent) => {
      if (!heroStage) return;
      const rect = heroStage.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetRotY = nx * 12;
      targetRotX = -ny * 9;
    };
    const onHeroLeave = () => {
      targetRotX = 0;
      targetRotY = 0;
    };

    if (heroStage && tiltWrapRef.current && !prefersReduced) {
      heroStage.addEventListener('pointermove', onHeroMove);
      heroStage.addEventListener('pointerleave', onHeroLeave);
      tiltTicker = () => {
        const ax = (targetRotX - curRotX) * 0.08;
        const ay = (targetRotY - curRotY) * 0.08;
        velX = (velX + ax) * 0.82;
        velY = (velY + ay) * 0.82;
        curRotX += velX;
        curRotY += velY;
        if (tiltWrapRef.current) {
          tiltWrapRef.current.style.transform = `rotateX(${curRotX.toFixed(2)}deg) rotateY(${curRotY.toFixed(2)}deg)`;
        }
        if (shadowRef.current) {
          shadowRef.current.style.transform = `translateX(${(-curRotY * 1.4).toFixed(1)}px) scale(${1 - Math.abs(curRotX) * 0.01})`;
        }
      };
      gsap.ticker.add(tiltTicker);
    }

    const gsapCtx = gsap.context(() => {
      if (prefersReduced) return;

      const frames = frameRefs.current.filter(
        (el): el is HTMLElement => el !== null
      );
      if (showcaseRef.current && frames.length === 4) {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: showcaseRef.current,
            start: 'top top',
            end: '+=240%',
            pin: true,
            scrub: 0.65,
            onUpdate: (self: { progress: number }) => {
              const prog = self.progress * 3.5;
              let nextIdx = 0;
              if (prog >= 3.05) nextIdx = 3;
              else if (prog >= 2.0) nextIdx = 2;
              else if (prog >= 0.95) nextIdx = 1;

              if (nextIdx !== stageIdxRef.current) {
                stageIdxRef.current = nextIdx;
                setCaptionBlur(true);
                if (stageTimerRef.current !== null) {
                  window.clearTimeout(stageTimerRef.current);
                }
                stageTimerRef.current = window.setTimeout(() => {
                  stageTimerRef.current = null;
                  setActiveStage(nextIdx);
                  setCaptionBlur(false);
                }, 100);
              }
            },
          },
        });

        const wipeStarts = [0.25, 1.3, 2.35];
        frames.forEach((frame, i) => {
          if (i === 0) return;
          tl.fromTo(
            frame,
            { clipPath: 'inset(0 0 0 100%)' },
            { clipPath: 'inset(0 0 0 0%)', ease: 'none', duration: 0.8 },
            wipeStarts[i - 1]
          );
        });
        tl.set({}, {}, 3.5);
      }

      if (bentoGridRef.current) {
        gsap.from('.reveal-tile', {
          y: 24,
          scale: 0.97,
          opacity: 0,
          duration: 0.6,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: bentoGridRef.current,
            start: 'top 84%',
            once: true,
          },
        });
      }
    });

    return () => {
      if (stageTimerRef.current !== null) {
        window.clearTimeout(stageTimerRef.current);
      }
      cleanupHeroGl();
      cleanupSpecsGl();
      cleanupVfxOverlay();
      gsapCtx.revert();
      if (tiltTicker) gsap.ticker.remove(tiltTicker);
      if (lenisTicker) gsap.ticker.remove(lenisTicker);
      lenis?.destroy();
      heroStage?.removeEventListener('pointermove', onHeroMove);
      heroStage?.removeEventListener('pointerleave', onHeroLeave);
    };
  }, []);

  // Optional auto-reel cycle for VFX showcase when user clicks dots or leaves autoReel on
  useEffect(() => {
    if (!autoReel) return;
    const id = window.setInterval(() => {
      const next = (stageIdxRef.current + 1) % MEDIA_SCENES.length;
      stageIdxRef.current = next;
      setActiveStage(next);
      frameRefs.current.forEach((frame, i) => {
        if (!frame) return;
        frame.style.clipPath =
          i <= next ? 'inset(0 0 0 0%)' : 'inset(0 0 0 100%)';
      });
    }, 5200);
    return () => window.clearInterval(id);
  }, [autoReel]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const selectStage = (idx: number) => {
    stageIdxRef.current = idx;
    setCaptionBlur(true);
    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
    }
    stageTimerRef.current = window.setTimeout(() => {
      stageTimerRef.current = null;
      setActiveStage(idx);
      setCaptionBlur(false);
    }, 100);
    frameRefs.current.forEach((frame, i) => {
      if (!frame) return;
      frame.style.clipPath =
        i <= idx ? 'inset(0 0 0 0%)' : 'inset(0 0 0 100%)';
    });
  };

  const selectHeroPhoto = (idx: number) => {
    setHeroPhotoIdx(idx);
    const scene = MEDIA_SCENES[idx];
    if (scene) setWorld(scene.world);
  };

  const updateSplit = (pct: number, animate: boolean) => {
    const clamped = Math.max(0, Math.min(100, pct));
    setSplitAnimate(animate);
    setSplitPct(clamped);
  };

  const handleCompPointerDown = (e: {
    currentTarget: HTMLDivElement;
    pointerId: number;
    clientX: number;
  }) => {
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    updateSplit(((e.clientX - rect.left) / rect.width) * 100, false);
  };

  const handleCompPointerMove = (e: {
    currentTarget: HTMLDivElement;
    clientX: number;
  }) => {
    if (!isDraggingRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    updateSplit(((e.clientX - rect.left) / rect.width) * 100, false);
  };

  const handleCompPointerUp = () => {
    isDraggingRef.current = false;
  };

  const copyArtistEmail = async () => {
    try {
      await navigator.clipboard.writeText('alexshreesh68@gmail.com');
      setEmailCopied(true);
      window.setTimeout(() => setEmailCopied(false), 1800);
    } catch {
      setEmailCopied(true);
      window.setTimeout(() => setEmailCopied(false), 1800);
    }
  };

  const handleInquirySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim()) return;
    setInquirySent(true);
    window.setTimeout(() => {
      setContactName('');
      setContactEmail('');
      setContactNotes('');
    }, 300);
    window.setTimeout(() => setInquirySent(false), 3200);
  };

  const activeHeroScene = MEDIA_SCENES[heroPhotoIdx];
  const activeStageScene = MEDIA_SCENES[activeStage];
  const activeCompareScene = MEDIA_SCENES[compareIdx];
  const activeGalleryScene = MEDIA_SCENES[gallerySlideIdx];

  return (
    <>
      <div className="grain-overlay" aria-hidden="true" />

      {/* Strict 3-Zone Single-Row Top Bar */}
      <header className="site-header" id="site-header">
        <div className="container header-inner">
          <a href="#hero" className="brand-lockup" aria-label="Alex Shreesh Home">
            <svg
              className="brand-mark"
              width="24"
              height="16"
              viewBox="0 0 28 18"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 14L7 4L12 13L17 2L22 14L26 8"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="brand-wordmark">Alex Shreesh</span>
          </a>

          <nav className="header-nav" aria-label="Primary navigation">
            <a href="#showcase" className="nav-link">{t.navShowcase}</a>
            <a href="#thermal" className="nav-link">{t.navCompare}</a>
            <a href="#craft" className="nav-link">{t.navGallery}</a>
            <a href="#analog-lab" className="nav-link">{t.navStudio}</a>
            <a href="#contact" className="nav-link">{t.navContact}</a>
          </nav>

          <div className="header-cta-zone">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setDrawerOpen(true)}
            >
              {t.studioDrawerBtn}
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* SECTION 1: Asymmetric Split Hero + World Color & Language Toolbar */}
        <section id="hero" className="hero">
          <canvas
            ref={heroCanvasRef}
            id="hero-gl-canvas"
            className="hero-canvas"
            aria-hidden="true"
          />

          <div className="container">
            <div className="hero-grid">
              <div className="hero-copy">
                <p className="eyebrow-meta">{t.heroKicker}</p>
                <h1 className="hero-title">{t.heroTitle}</h1>
                <p className="hero-sub">{t.heroSub}</p>

                <div className="hero-actions">
                  <a
                    href="#analog-lab"
                    className="btn btn-primary"
                    onClick={() => setPlaySignal((n) => n + 1)}
                  >
                    {t.heroCtaPrimary}
                  </a>
                  <a href="#showcase" className="btn btn-ghost">
                    {t.heroCtaSecondary}
                  </a>
                </div>

                {/* World Color + Theme + Language Controls (cleanly below fold CTAs) */}
                <div className="hero-toolbar">
                  <div
                    className="world-swatches"
                    role="radiogroup"
                    aria-label="World color palette"
                  >
                    {(Object.keys(WORLD_THEMES) as WorldId[]).map((wId) => {
                      const wMeta = WORLD_THEMES[wId];
                      const active = world === wId;
                      return (
                        <button
                          key={wId}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`swatch-btn${active ? ' is-active' : ''}`}
                          onClick={() => setWorld(wId)}
                        >
                          <span
                            className="swatch-dot"
                            style={{ backgroundColor: wMeta.dot }}
                          />
                          <span className="swatch-label">{wMeta.name[lang]}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="utility-switches">
                    <button
                      type="button"
                      className="util-btn"
                      onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}
                      aria-label="Switch language between English and Nepali"
                    >
                      {lang === 'en' ? 'EN / नेपाली' : 'नेपाली / EN'}
                    </button>
                    <button
                      type="button"
                      className="util-btn"
                      onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                      aria-label="Toggle light and dark theme"
                    >
                      {theme === 'light'
                        ? lang === 'en'
                          ? 'Dark Studio'
                          : 'डार्क मोड'
                        : lang === 'en'
                          ? 'Light Studio'
                          : 'लाइट मोड'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="hero-stage" ref={heroStageRef} id="hero-stage">
                <div className="flask-tilt-wrap hero-frame-wrap" ref={tiltWrapRef}>
                  <div className="hero-photo-frame">
                    <img
                      src={activeHeroScene.src}
                      alt={activeHeroScene.alt[lang]}
                      className={`hero-stage-img vfx-anim-${activeHeroScene.vfxStyle}`}
                      style={{ filter: activeHeroScene.gradedFilter }}
                      referrerPolicy="no-referrer"
                      onClick={() => setLightboxIdx(heroPhotoIdx)}
                    />
                    <div className="hero-frame-caption">
                      <span>{activeHeroScene.title[lang]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeHeroScene.vfxLabel[lang]}</span>
                    </div>
                  </div>
                </div>
                <div className="flask-shadow" ref={shadowRef} aria-hidden="true" />

                {/* Instant 4-Photo World Switcher */}
                <div
                  className="hero-swatches"
                  role="tablist"
                  aria-label="Select artist visual frame"
                >
                  {MEDIA_SCENES.map((scene, idx) => (
                    <button
                      key={scene.id}
                      type="button"
                      role="tab"
                      aria-selected={heroPhotoIdx === idx}
                      className={`swatch-btn${heroPhotoIdx === idx ? ' is-active' : ''}`}
                      onClick={() => selectHeroPhoto(idx)}
                    >
                      <span
                        className="swatch-dot"
                        style={{ backgroundColor: WORLD_THEMES[scene.world].dot }}
                      />
                      <span className="swatch-label">{scene.title[lang]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Full-Width Studio Metrics Strip */}
            <div className="hero-metrics-strip">
              <div className="hero-metric-cell">
                <span className="hero-metric-num">{t.metricGenres}</span>
                <span className="hero-metric-label">{t.metricGenresLabel}</span>
              </div>
              <div className="hero-metric-cell">
                <span className="hero-metric-num">{t.metricStems}</span>
                <span className="hero-metric-label">{t.metricStemsLabel}</span>
              </div>
              <div className="hero-metric-cell">
                <span className="hero-metric-num">{t.metricSteps}</span>
                <span className="hero-metric-label">{t.metricStepsLabel}</span>
              </div>
              <div className="hero-metric-cell">
                <span className="hero-metric-num">{t.metricVfx}</span>
                <span className="hero-metric-label">{t.metricVfxLabel}</span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Pinned 4-Scene Multi-VFX Motion Showcase */}
        <section id="showcase" ref={showcaseRef} className="showcase-pin">
          <div className="showcase-viewport" id="showcase-viewport">
            <div className="showcase-frames" id="showcase-frames">
              {MEDIA_SCENES.map((scene, i) => (
                <figure
                  key={scene.id}
                  ref={(el: HTMLElement | null) => {
                    frameRefs.current[i] = el;
                  }}
                  className={`showcase-frame${i === 0 ? ' is-active' : ''}`}
                  data-index={i}
                >
                  <img
                    src={scene.src}
                    alt={scene.alt[lang]}
                    className={`showcase-img vfx-anim-${scene.vfxStyle}`}
                    style={{ filter: scene.gradedFilter }}
                    referrerPolicy="no-referrer"
                  />
                </figure>
              ))}
            </div>

            {/* Procedural Live VFX Canvas Overlay */}
            <canvas
              ref={vfxStageCanvasRef}
              className="vfx-canvas-overlay"
              aria-hidden="true"
            />

            <div className="showcase-hud">
              <div
                className={`showcase-caption${captionBlur ? ' is-blurring' : ''}`}
                id="showcase-caption"
              >
                <p className="caption-meta-inline">
                  <span>{activeStageScene.vfxLabel[lang]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeStageScene.lutName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeStageScene.lensSpec}</span>
                </p>
                <h2 className="caption-title" id="caption-title">
                  {activeStageScene.title[lang]}
                </h2>
                <p className="caption-sub" id="caption-sub">
                  {activeStageScene.sub[lang]}
                </p>
              </div>

              <div className="showcase-controls-cluster">
                <button
                  type="button"
                  className="hud-action-btn"
                  onClick={() => setAutoReel((v) => !v)}
                >
                  {autoReel ? t.autoReelPause : t.autoReelPlay}
                </button>
                <button
                  type="button"
                  className="hud-action-btn"
                  onClick={() => setLightboxIdx(activeStage)}
                >
                  {t.expandLightbox}
                </button>
                <div
                  className="showcase-dots"
                  role="tablist"
                  aria-label="VFX reel scenes"
                >
                  {MEDIA_SCENES.map((scene, i) => (
                    <button
                      key={scene.id}
                      type="button"
                      role="tab"
                      aria-selected={activeStage === i}
                      className={`stage-dot${activeStage === i ? ' is-active' : ''}`}
                      aria-label={scene.title[lang]}
                      onClick={() => selectStage(i)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: Interactive Raw vs Graded VFX Comparison Slider */}
        <section id="thermal" className="thermal-section">
          <div className="container thermal-grid">
            <div className="comparison-col">
              <div
                className="comparison-wrap"
                id="comparison-wrap"
                onPointerDown={handleCompPointerDown}
                onPointerMove={handleCompPointerMove}
                onPointerUp={handleCompPointerUp}
                onPointerCancel={handleCompPointerUp}
              >
                <div className="comparison-layer">
                  <img
                    src={activeCompareScene.src}
                    alt={`${activeCompareScene.alt[lang]} — VFX graded`}
                    className="comparison-img"
                    style={{ filter: activeCompareScene.gradedFilter }}
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div
                  className="comparison-layer comparison-cold"
                  id="comparison-cold"
                  style={{
                    clipPath: `inset(0 ${100 - splitPct}% 0 0)`,
                    transition: splitAnimate
                      ? 'clip-path 380ms var(--ease-out)'
                      : 'none',
                  }}
                >
                  <img
                    src={activeCompareScene.src}
                    alt={`${activeCompareScene.alt[lang]} — Raw frame`}
                    className="comparison-img"
                    style={{ filter: activeCompareScene.rawFilter }}
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div
                  className={`comparison-handle${
                    splitPct <= 2 || splitPct >= 98 ? ' is-edge' : ''
                  }`}
                  id="comparison-handle"
                  role="slider"
                  tabIndex={0}
                  aria-label="Compare raw frame and VFX graded frame"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(splitPct)}
                  style={{
                    left: `clamp(22px, ${splitPct}%, calc(100% - 22px))`,
                    transition: splitAnimate
                      ? 'left 380ms var(--ease-out)'
                      : 'none',
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft') updateSplit(splitPct - 8, true);
                    if (e.key === 'ArrowRight') updateSplit(splitPct + 8, true);
                  }}
                >
                  <div className="handle-line" />
                  <div className="handle-knob">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 256 256"
                      fill="none"
                      aria-hidden="true"
                    >
                      <polyline
                        points="176 144 208 176 176 208"
                        stroke="currentColor"
                        strokeWidth="20"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <line
                        x1="48"
                        y1="176"
                        x2="208"
                        y2="176"
                        stroke="currentColor"
                        strokeWidth="20"
                        strokeLinecap="round"
                      />
                      <polyline
                        points="80 112 48 80 80 48"
                        stroke="currentColor"
                        strokeWidth="20"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <line
                        x1="208"
                        y1="80"
                        x2="48"
                        y2="80"
                        stroke="currentColor"
                        strokeWidth="20"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Scene selector for the comparison slider */}
              <div className="compare-scene-tabs" role="tablist" aria-label="Choose scene to compare">
                {MEDIA_SCENES.map((scene, idx) => (
                  <button
                    key={scene.id}
                    type="button"
                    role="tab"
                    aria-selected={compareIdx === idx}
                    className={`mini-tab${compareIdx === idx ? ' is-active' : ''}`}
                    onClick={() => setCompareIdx(idx)}
                  >
                    {scene.title[lang]}
                  </button>
                ))}
              </div>
            </div>

            <div className="thermal-copy">
              <p className="eyebrow-meta">
                {activeCompareScene.lutName} · {activeCompareScene.lensSpec}
              </p>
              <h2 className="section-title">{t.compareTitle}</h2>
              <p className="section-sub">{t.compareSub}</p>

              <div
                className="segmented-control"
                role="tablist"
                aria-label="Grade comparison mode"
              >
                <button
                  type="button"
                  role="tab"
                  className={`seg-btn${splitPct >= 98 ? ' is-active' : ''}`}
                  aria-selected={splitPct >= 98}
                  onClick={() => updateSplit(100, true)}
                >
                  {t.compareRaw}
                </button>
                <button
                  type="button"
                  role="tab"
                  className={`seg-btn${splitPct > 2 && splitPct < 98 ? ' is-active' : ''}`}
                  aria-selected={splitPct > 2 && splitPct < 98}
                  onClick={() => updateSplit(50, true)}
                >
                  50 / 50
                </button>
                <button
                  type="button"
                  role="tab"
                  className={`seg-btn${splitPct <= 2 ? ' is-active' : ''}`}
                  aria-selected={splitPct <= 2}
                  onClick={() => updateSplit(0, true)}
                >
                  {t.compareVfx}
                </button>
              </div>

              <div className="thermal-metrics">
                <div className="metric-item">
                  <span className="metric-value">{activeCompareScene.lutName}</span>
                  <span className="metric-label">Color Pipeline</span>
                </div>
                <div className="metric-item">
                  <span className="metric-value">{activeCompareScene.vfxLabel[lang]}</span>
                  <span className="metric-label">Active Motion Pass</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: Multi-Format Aspect Showcase & Audio-Reactive Bento */}
        <section id="craft" className="bento-section">
          <div className="container">
            <div className="section-header-flex">
              <div>
                <p className="eyebrow-meta">
                  Multi-Aspect Slide Studio · 16:9 · 4:3 · 1:1 · 9:16
                </p>
                <h2 className="section-title">{t.galleryTitle}</h2>
                <p className="section-sub">{t.gallerySub}</p>
              </div>

              <div
                className="aspect-switcher"
                role="tablist"
                aria-label="Frame aspect ratio selector"
              >
                {ASPECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={aspectMode === opt.id}
                    className={`mini-tab${aspectMode === opt.id ? ' is-active' : ''}`}
                    onClick={() => setAspectMode(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bento-grid" ref={bentoGridRef}>
              {/* Tall Interactive Multi-Size Slide Frame */}
              <article className="bento-tile bento-tall reveal-tile bento-aspect-stage">
                <div className="aspect-stage-inner">
                  <div
                    className="aspect-frame-box"
                    data-aspect={aspectMode}
                    onClick={() => setLightboxIdx(gallerySlideIdx)}
                  >
                    <img
                      src={activeGalleryScene.src}
                      alt={activeGalleryScene.alt[lang]}
                      className={`aspect-frame-img vfx-anim-${activeGalleryScene.vfxStyle}`}
                      style={{ filter: activeGalleryScene.gradedFilter }}
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>
                <div className="bento-footer bento-footer-row">
                  <div>
                    <h3 className="bento-title">{activeGalleryScene.title[lang]}</h3>
                    <p className="bento-sub">
                      {aspectMode} · {activeGalleryScene.vfxLabel[lang]}
                    </p>
                  </div>
                  <div className="slide-arrows">
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label="Previous slide"
                      onClick={() =>
                        setGallerySlideIdx(
                          (gallerySlideIdx - 1 + MEDIA_SCENES.length) %
                            MEDIA_SCENES.length
                        )
                      }
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label="Next slide"
                      onClick={() =>
                        setGallerySlideIdx((gallerySlideIdx + 1) % MEDIA_SCENES.length)
                      }
                    >
                      →
                    </button>
                  </div>
                </div>
              </article>

              {/* Top-Right Studio Booth Tile */}
              <article
                className="bento-tile bento-top reveal-tile is-clickable"
                onClick={() => setLightboxIdx(0)}
              >
                <img
                  src={MEDIA_SCENES[0].src}
                  alt={MEDIA_SCENES[0].alt[lang]}
                  className="bento-img"
                  style={{ filter: MEDIA_SCENES[0].gradedFilter }}
                  referrerPolicy="no-referrer"
                />
                <div className="bento-footer">
                  <h3 className="bento-title">{MEDIA_SCENES[0].title[lang]}</h3>
                  <p className="bento-sub">{MEDIA_SCENES[0].vfxLabel[lang]}</p>
                </div>
              </article>

              {/* Bottom-Right Audio-Reactive 3D Harmonic Wireframe */}
              <article className="bento-tile bento-bottom reveal-tile">
                <canvas
                  ref={specsCanvasRef}
                  id="specs-gl-canvas"
                  className="specs-canvas"
                  aria-hidden="true"
                />
                <div className="bento-footer bento-footer-specs">
                  <div>
                    <h3 className="bento-title">Alex Shreesh Lab</h3>
                    <p className="bento-sub">Audio-reactive 3D harmonic field</p>
                  </div>
                  <span className="spec-meta-tag">48 kHz · WebGL</span>
                </div>
              </article>
            </div>

            {/* 4-Scene Slide Strip Across All Photos */}
            <div className="scene-strip">
              {MEDIA_SCENES.map((scene, idx) => (
                <button
                  key={scene.id}
                  type="button"
                  className={`scene-thumb-card${
                    gallerySlideIdx === idx ? ' is-active' : ''
                  }`}
                  onClick={() => {
                    setGallerySlideIdx(idx);
                    setWorld(scene.world);
                  }}
                >
                  <div className="scene-thumb-media">
                    <img
                      src={scene.src}
                      alt={scene.alt[lang]}
                      style={{ filter: scene.gradedFilter }}
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="scene-thumb-body">
                    <div className="scene-thumb-title">{scene.title[lang]}</div>
                    <div className="scene-thumb-meta">
                      {scene.vfxLabel[lang]} · {scene.aspectNatural}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5: Analog Lab Synthesizer, 16-Step Sequencer & Pro Mixing Console */}
        <AnalogLabDaw
          lang={lang}
          onSyncWorld={(w) => setWorld(w)}
          externalPlaySignal={playSignal}
        />

        {/* SECTION 6: Direct Booking & Contact */}
        <section id="contact" className="contact-section">
          <div className="container contact-grid">
            <div className="contact-info">
              <p className="eyebrow-meta">Alex Shreesh · Official Studio Desk</p>
              <h2 className="section-title">{t.contactTitle}</h2>
              <p className="section-sub">{t.contactSub}</p>

              <div className="email-card">
                <div>
                  <span className="email-label">Direct Gmail</span>
                  <a
                    href="mailto:alexshreesh68@gmail.com"
                    className="email-address"
                  >
                    alexshreesh68@gmail.com
                  </a>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={copyArtistEmail}
                >
                  {emailCopied ? t.emailCopied : t.copyEmail}
                </button>
              </div>
            </div>

            <form className="contact-form" onSubmit={handleInquirySubmit}>
              <label className="form-field">
                <span>{lang === 'en' ? 'Your Name' : 'तपाईंको नाम'}</span>
                <input
                  type="text"
                  required
                  placeholder={lang === 'en' ? 'Producer / Director name' : 'नाम लेख्नुहोस्'}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
              </label>
              <label className="form-field">
                <span>{lang === 'en' ? 'Your Email' : 'तपाईंको इमेल'}</span>
                <input
                  type="email"
                  required
                  placeholder="name@studio.com"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </label>
              <label className="form-field">
                <span>{lang === 'en' ? 'Project & Instrument Notes' : 'प्रोजेक्ट विवरण'}</span>
                <textarea
                  rows={3}
                  placeholder={
                    lang === 'en'
                      ? 'Vocals, Piano/Guitar stem production, or VFX music video...'
                      : 'भोकल, पियानो/गिटार वा VFX म्युजिक भिडियोको बारेमा लेख्नुहोस्...'
                  }
                  value={contactNotes}
                  onChange={(e) => setContactNotes(e.target.value)}
                />
              </label>
              <button type="submit" className="btn btn-primary btn-full">
                {inquirySent ? t.inquirySent : t.sendMessage}
              </button>
            </form>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span className="footer-brand">Alex Shreesh</span>
          <span className="footer-tag">{t.footerTag}</span>
          <a href="mailto:alexshreesh68@gmail.com" className="footer-copy">
            alexshreesh68@gmail.com
          </a>
        </div>
      </footer>

      {/* Slide-Over Studio Session Drawer */}
      <div
        className="drawer-backdrop"
        id="drawer-backdrop"
        hidden={!drawerOpen}
        onClick={() => setDrawerOpen(false)}
      />
      <aside
        className="bag-drawer"
        id="studio-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        hidden={!drawerOpen}
      >
        <div className="drawer-header">
          <h2 id="drawer-title" className="drawer-title">
            {lang === 'en' ? 'Alex Shreesh Studio' : 'एलेक्स श्रीश स्टुडियो'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close studio drawer"
            onClick={() => setDrawerOpen(false)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="drawer-body">
          <div className="drawer-section-block">
            <span className="config-label">{t.worldLabel}</span>
            <div className="option-row">
              {(Object.keys(WORLD_THEMES) as WorldId[]).map((wId) => (
                <button
                  key={wId}
                  type="button"
                  className={`pill-option${world === wId ? ' is-active' : ''}`}
                  onClick={() => setWorld(wId)}
                >
                  <span
                    className="dot"
                    style={{ backgroundColor: WORLD_THEMES[wId].dot }}
                  />
                  {WORLD_THEMES[wId].name[lang]}
                </button>
              ))}
            </div>
          </div>

          <div className="drawer-section-block">
            <span className="config-label">
              {lang === 'en' ? 'Display & Language' : 'थिम र भाषा'}
            </span>
            <div className="option-row">
              <button
                type="button"
                className={`pill-option${theme === 'light' ? ' is-active' : ''}`}
                onClick={() => setTheme('light')}
              >
                Light
              </button>
              <button
                type="button"
                className={`pill-option${theme === 'dark' ? ' is-active' : ''}`}
                onClick={() => setTheme('dark')}
              >
                Dark
              </button>
              <button
                type="button"
                className={`pill-option${lang === 'en' ? ' is-active' : ''}`}
                onClick={() => setLang('en')}
              >
                English
              </button>
              <button
                type="button"
                className={`pill-option${lang === 'ne' ? ' is-active' : ''}`}
                onClick={() => setLang('ne')}
              >
                नेपाली
              </button>
            </div>
          </div>

          <div className="drawer-section-block">
            <span className="config-label">
              {lang === 'en' ? 'Direct Contact' : 'सिधा सम्पर्क'}
            </span>
            <p className="drawer-contact-mail">alexshreesh68@gmail.com</p>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={copyArtistEmail}
            >
              {emailCopied ? t.emailCopied : t.copyEmail}
            </button>
          </div>
        </div>

        <div className="drawer-footer">
          <a
            href="#analog-lab"
            className="btn btn-primary btn-full"
            onClick={() => {
              setDrawerOpen(false);
              setPlaySignal((n) => n + 1);
            }}
          >
            {t.heroCtaPrimary}
          </a>
        </div>
      </aside>

      {/* Fullscreen VFX Lightbox */}
      <VfxLightboxModal
        sceneIndex={lightboxIdx}
        lang={lang}
        onClose={() => setLightboxIdx(null)}
        onSelectIndex={(idx) => setLightboxIdx(idx)}
      />
    </>
  );
}
