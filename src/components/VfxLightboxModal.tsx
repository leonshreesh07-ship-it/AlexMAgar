import { useEffect, useRef } from 'react';
import { dawEngine } from '../audio/dawEngine';
import { Language, MEDIA_SCENES } from '../data/studioData';
import { initVfxOverlayCanvas } from '../webgl/vfxOverlayCanvas';

interface VfxLightboxModalProps {
  sceneIndex: number | null;
  lang: Language;
  onClose: () => void;
  onSelectIndex: (idx: number) => void;
}

export default function VfxLightboxModal({
  sceneIndex,
  lang,
  onClose,
  onSelectIndex,
}: VfxLightboxModalProps) {
  const vfxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeIdx = sceneIndex ?? 0;
  const scene = MEDIA_SCENES[activeIdx];

  useEffect(() => {
    if (sceneIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        onSelectIndex((sceneIndex + 1) % MEDIA_SCENES.length);
      }
      if (e.key === 'ArrowLeft') {
        onSelectIndex((sceneIndex - 1 + MEDIA_SCENES.length) % MEDIA_SCENES.length);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [sceneIndex, onClose, onSelectIndex]);

  useEffect(() => {
    if (sceneIndex === null) return;
    return initVfxOverlayCanvas(
      vfxCanvasRef.current,
      () => MEDIA_SCENES[sceneIndex]?.vfxStyle ?? 'acoustic-pulse',
      () => dawEngine.getMasterEnergy()
    );
  }, [sceneIndex]);

  if (sceneIndex === null || !scene) return null;

  return (
    <div
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={scene.title[lang]}
      onClick={onClose}
    >
      <div className="lightbox-shell" onClick={(e) => e.stopPropagation()}>
        <div className="lightbox-top">
          <div className="lightbox-meta-line">
            <span>{scene.title[lang]}</span>
            <span aria-hidden="true">·</span>
            <span>{scene.vfxLabel[lang]}</span>
            <span aria-hidden="true">·</span>
            <span className="mono-val">{scene.lutName} · {scene.lensSpec}</span>
          </div>
          <button
            type="button"
            className="icon-btn lightbox-close"
            aria-label="Close fullscreen viewer"
            onClick={onClose}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="lightbox-stage">
          <img
            src={scene.src}
            alt={scene.alt[lang]}
            className={`lightbox-img vfx-anim-${scene.vfxStyle}`}
            style={{ filter: scene.gradedFilter }}
            referrerPolicy="no-referrer"
          />
          <canvas ref={vfxCanvasRef} className="vfx-canvas-overlay" aria-hidden="true" />
        </div>

        <div className="lightbox-bottom">
          <p className="lightbox-caption">{scene.sub[lang]}</p>
          <div className="lightbox-nav">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() =>
                onSelectIndex((activeIdx - 1 + MEDIA_SCENES.length) % MEDIA_SCENES.length)
              }
            >
              {lang === 'en' ? 'Previous' : 'अघिल्लो'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onSelectIndex((activeIdx + 1) % MEDIA_SCENES.length)}
            >
              {lang === 'en' ? 'Next Scene' : 'अर्को दृश्य'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
