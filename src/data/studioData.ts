export type Language = 'en' | 'ne';
export type ThemeMode = 'light' | 'dark';
export type WorldId = 'alpine' | 'mint' | 'blossom' | 'crimson';
export type InstrumentId = 'piano' | 'bass' | 'drums' | 'guitar';
export type AspectMode = '16/9' | '4/3' | '1/1' | '9/16';
export type VfxStyleId =
  | 'acoustic-pulse'
  | 'sakura-drift'
  | 'anamorphic-noir'
  | 'crimson-prism';

export interface WorldThemeMeta {
  id: WorldId;
  dot: string;
  name: { en: string; ne: string };
  tag: { en: string; ne: string };
  glLightBg: [number, number, number];
  glLightAccent: [number, number, number];
  glDarkBg: [number, number, number];
  glDarkAccent: [number, number, number];
}

export const WORLD_THEMES: Record<WorldId, WorldThemeMeta> = {
  alpine: {
    id: 'alpine',
    dot: '#48634B',
    name: { en: 'Alpine Sage', ne: 'अल्पाइन सेज' },
    tag: { en: 'Remix Mineral', ne: 'रिमिक्स मिनरल' },
    glLightBg: [0.953, 0.965, 0.957],
    glLightAccent: [0.239, 0.341, 0.251],
    glDarkBg: [0.047, 0.063, 0.055],
    glDarkAccent: [0.282, 0.388, 0.294],
  },
  mint: {
    id: 'mint',
    dot: '#287255',
    name: { en: 'Studio Mint', ne: 'स्टुडियो मिन्ट' },
    tag: { en: 'Vocal Booth', ne: 'भोकल बुथ' },
    glLightBg: [0.925, 0.965, 0.945],
    glLightAccent: [0.145, 0.447, 0.329],
    glDarkBg: [0.043, 0.075, 0.059],
    glDarkAccent: [0.239, 0.639, 0.455],
  },
  blossom: {
    id: 'blossom',
    dot: '#3B7DD8',
    name: { en: 'Blossom Sky', ne: 'ब्लसम स्काई' },
    tag: { en: 'Horizon Glow', ne: 'होराइजन ग्लो' },
    glLightBg: [0.933, 0.957, 0.984],
    glLightAccent: [0.184, 0.435, 0.753],
    glDarkBg: [0.047, 0.067, 0.102],
    glDarkAccent: [0.416, 0.659, 0.91],
  },
  crimson: {
    id: 'crimson',
    dot: '#A61C24',
    name: { en: 'Crimson Noir', ne: 'क्रिमसन नोयर' },
    tag: { en: 'Stage Portrait', ne: 'स्टेज पोर्ट्रेट' },
    glLightBg: [0.961, 0.945, 0.945],
    glLightAccent: [0.651, 0.11, 0.141],
    glDarkBg: [0.067, 0.047, 0.051],
    glDarkAccent: [0.831, 0.231, 0.263],
  },
};

export interface MediaScene {
  id: string;
  src: string;
  world: WorldId;
  vfxStyle: VfxStyleId;
  aspectNatural: string;
  alt: { en: string; ne: string };
  title: { en: string; ne: string };
  sub: { en: string; ne: string };
  vfxLabel: { en: string; ne: string };
  lutName: string;
  lensSpec: string;
  rawFilter: string;
  gradedFilter: string;
}

export const MEDIA_SCENES: MediaScene[] = [
  {
    id: 'vocal-booth',
    src: '/assets/aistudio/mq3_470dfd82.webp',
    world: 'mint',
    vfxStyle: 'acoustic-pulse',
    aspectNatural: '16:9',
    alt: {
      en: 'Alex Shreesh recording vocals with studio headphones and condenser microphone in mint acoustic booth',
      ne: 'एलेक्स श्रीश मिन्ट एकस्टिक बुथमा हेडफोन र कन्डेन्सर माइकसहित भोकल रेकर्डिङ गर्दै',
    },
    title: { en: 'Booth Frequency', ne: 'बुथ फ्रिक्वेन्सी' },
    sub: {
      en: 'Live condenser capture inside the mint acoustic room with reactive soundwave VFX.',
      ne: 'मिन्ट एकस्टिक कोठामा लाइभ भोकल रेकर्डिङ र साउन्डवेभ VFX एनिमेसन।',
    },
    vfxLabel: { en: 'Acoustic Ripple VFX', ne: 'एकस्टिक रिपल VFX' },
    lutName: 'Mint-800T',
    lensSpec: '35mm f/1.8',
    rawFilter: 'saturate(0.88) contrast(0.95) brightness(0.98)',
    gradedFilter: 'saturate(1.22) contrast(1.16) hue-rotate(-6deg) brightness(1.04)',
  },
  {
    id: 'blossom-horizon',
    src: '/assets/aistudio/MAI_935236fc79271de3_935236fc.png',
    world: 'blossom',
    vfxStyle: 'sakura-drift',
    aspectNatural: '16:9',
    alt: {
      en: 'Pink magnolia blossom tree under vivid blue sky and sunlit horizon casting long shadows',
      ne: 'नीलो आकाश र घमाइलो क्षितिजमुनि गुलाबी फूल फुलेको रूख र लामो छाया',
    },
    title: { en: 'Blossom Horizon', ne: 'ब्लसम क्षितिज' },
    sub: {
      en: 'Drifting petal particles and volumetric horizon rays synchronized to ambient piano chords.',
      ne: 'बगिरहेका फूलका पत्रहरू र पियानो कर्डसँग सिङ्क भएको सुनौलो प्रकाश।',
    },
    vfxLabel: { en: 'Sakura Particle VFX', ne: 'साकुरा पार्टिकल VFX' },
    lutName: 'Sky-Velvia',
    lensSpec: '24mm f/2.8',
    rawFilter: 'saturate(0.82) contrast(0.92) brightness(1.02)',
    gradedFilter: 'saturate(1.32) contrast(1.14) brightness(1.06)',
  },
  {
    id: 'obsidian-drive',
    src: '/assets/aistudio/Copilot_20260429_205306_209f13dd.png',
    world: 'alpine',
    vfxStyle: 'anamorphic-noir',
    aspectNatural: '3:2',
    alt: {
      en: 'Alex Shreesh seated inside a black luxury sedan wearing a tailored black suit and silver cross pendant',
      ne: 'कालो लक्जरी कारभित्र कालो सुट र चाँदीको लकेटमा एलेक्स श्रीश',
    },
    title: { en: 'Obsidian Arrival', ne: 'ओब्सिडियन अराइभल' },
    sub: {
      en: 'Anamorphic lens sweep and monochrome silver contrast graded for late-night synthwave.',
      ne: 'एनामोर्फिक लेन्स स्वीप र रात्रि सिन्थवेभका लागि सिल्भर कन्ट्रास्ट ग्रेडिङ।',
    },
    vfxLabel: { en: 'Anamorphic Noir VFX', ne: 'एनामोर्फिक नोयर VFX' },
    lutName: 'Basalt-2383',
    lensSpec: '50mm Anamorphic',
    rawFilter: 'saturate(0.9) contrast(0.94)',
    gradedFilter: 'saturate(0.58) contrast(1.26) brightness(1.03)',
  },
  {
    id: 'crimson-frame',
    src: '/assets/aistudio/Copilot_20260501_151118_46753451.png',
    world: 'crimson',
    vfxStyle: 'crimson-prism',
    aspectNatural: '2:3',
    alt: {
      en: 'Alex Shreesh standing beside a black coupe wearing a crimson tailored suit and crisp white shirt',
      ne: 'कालो कारको छेउमा क्रिमसन रातो सुट र सेतो सर्टमा एलेक्स श्रीश',
    },
    title: { en: 'Crimson Spotlight', ne: 'क्रिमसन स्पटलाइट' },
    sub: {
      en: 'Kinetic prism refraction and velvet crimson rim highlights across editorial portrait framing.',
      ne: 'प्रिज्म रिफ्रेक्सन र क्रिमसन रिम लाइटसहितको आधुनिक पोर्ट्रेट एनिमेसन।',
    },
    vfxLabel: { en: 'Kinetic Prism VFX', ne: 'काइनेटिक प्रिज्म VFX' },
    lutName: 'Crimson-Print',
    lensSpec: '85mm f/1.4',
    rawFilter: 'saturate(0.84) contrast(0.95)',
    gradedFilter: 'saturate(1.28) contrast(1.18) brightness(1.02)',
  },
];

export type DrumHit = '' | 'kick' | 'snare' | 'hat' | 'kick+hat' | 'snare+hat' | 'clap';

export interface StepCell {
  active: boolean;
  notes?: number[]; // MIDI notes for melodic instruments
  drum?: DrumHit;   // Drum hit type
  velocity: number; // 0.3..1.0
}

export interface GenrePreset {
  id: string;
  index: string;
  name: { en: string; ne: string };
  subtitle: { en: string; ne: string };
  bpm: number;
  swing: number;
  keyLabel: string;
  world: WorldId;
  macros: {
    cutoff: number;    // Hz 300..12000
    resonance: number; // 0.5..10
    warmth: number;    // 0..1
    space: number;     // 0..1 (reverb/delay)
    detune: number;    // 0..25 cents
  };
  tracks: Record<InstrumentId, StepCell[]>;
}

const m = (notes: number[], velocity = 0.82): StepCell => ({
  active: true,
  notes,
  velocity,
});
const off = (): StepCell => ({ active: false, notes: [], drum: '', velocity: 0.75 });
const d = (drum: DrumHit, velocity = 0.88): StepCell => ({
  active: true,
  drum,
  velocity,
});

export const GENRE_PRESETS: GenrePreset[] = [
  {
    id: 'himalayan-lofi',
    index: '01',
    name: { en: 'Himalayan Lo-Fi', ne: 'हिमालयन लो-फाइ' },
    subtitle: {
      en: 'Warm Rhodes chords, sub bass, dusty kit & acoustic plucks',
      ne: 'नरम पियानो कर्ड, सब बास, डस्टी ड्रम्स र एकस्टिक गिटार',
    },
    bpm: 82,
    swing: 0.16,
    keyLabel: 'F Minor',
    world: 'alpine',
    macros: { cutoff: 4200, resonance: 1.8, warmth: 0.45, space: 0.52, detune: 11 },
    tracks: {
      piano: [
        m([53, 56, 60, 63], 0.82), off(), off(), off(),
        off(), off(), m([53, 56, 60, 65], 0.7), off(),
        m([51, 55, 58, 63], 0.8), off(), off(), off(),
        off(), m([49, 53, 56, 60], 0.75), off(), off(),
      ],
      bass: [
        m([41], 0.9), off(), off(), m([41], 0.65),
        off(), off(), m([44], 0.78), off(),
        m([39], 0.88), off(), off(), off(),
        m([37], 0.82), off(), m([39], 0.7), off(),
      ],
      drums: [
        d('kick+hat', 0.92), off(), d('hat', 0.55), off(),
        d('snare+hat', 0.86), off(), d('hat', 0.5), d('kick', 0.68),
        d('kick+hat', 0.85), off(), d('hat', 0.55), d('kick', 0.6),
        d('snare+hat', 0.88), off(), d('hat', 0.52), d('clap', 0.55),
      ],
      guitar: [
        off(), off(), m([65], 0.74), off(),
        m([68], 0.7), off(), m([72], 0.76), off(),
        off(), m([63], 0.72), off(), m([67], 0.68),
        off(), m([68], 0.75), off(), m([65], 0.65),
      ],
    },
  },
  {
    id: 'midnight-trap',
    index: '02',
    name: { en: 'Midnight Booth Trap', ne: 'मिडनाइट बुथ ट्र्याप' },
    subtitle: {
      en: 'Dark studio keys, glide 808s, crisp hats & chorus guitar',
      ne: 'डार्क किज, 808 बास, क्रिस्प हाइ-ह्याट र कोरस गिटार',
    },
    bpm: 128,
    swing: 0.04,
    keyLabel: 'C# Minor',
    world: 'mint',
    macros: { cutoff: 6800, resonance: 2.6, warmth: 0.62, space: 0.44, detune: 7 },
    tracks: {
      piano: [
        m([49, 52, 56], 0.85), off(), off(), off(),
        off(), off(), m([49, 52, 59], 0.75), off(),
        m([45, 49, 52], 0.82), off(), off(), off(),
        m([47, 51, 54], 0.78), off(), off(), off(),
      ],
      bass: [
        m([37], 0.96), off(), off(), m([37], 0.75),
        off(), off(), off(), m([40], 0.85),
        m([33], 0.92), off(), m([33], 0.7), off(),
        m([35], 0.88), off(), m([37], 0.76), off(),
      ],
      drums: [
        d('kick+hat', 0.96), d('hat', 0.45), d('hat', 0.6), d('hat', 0.5),
        d('clap', 0.92), d('hat', 0.52), d('kick+hat', 0.8), d('hat', 0.62),
        d('hat', 0.65), d('kick', 0.82), d('hat', 0.55), d('hat', 0.7),
        d('snare+hat', 0.95), d('hat', 0.5), d('hat', 0.65), d('hat', 0.75),
      ],
      guitar: [
        m([61], 0.75), off(), m([64], 0.72), off(),
        m([68], 0.8), off(), m([64], 0.7), off(),
        m([61], 0.75), off(), m([63], 0.7), off(),
        m([64], 0.78), off(), m([68], 0.82), off(),
      ],
    },
  },
  {
    id: 'synthwave-horizon',
    index: '03',
    name: { en: 'Blossom Synthwave', ne: 'ब्लसम सिन्थवेभ' },
    subtitle: {
      en: 'Analog poly-keys, driven pulse bass, gated drums & shimmer guitar',
      ne: 'एनालग सिन्थ, ड्राइभ बास, गेटेड ड्रम्स र सिमर गिटार',
    },
    bpm: 108,
    swing: 0.0,
    keyLabel: 'A Minor',
    world: 'blossom',
    macros: { cutoff: 8400, resonance: 3.1, warmth: 0.5, space: 0.64, detune: 16 },
    tracks: {
      piano: [
        m([57, 60, 64], 0.86), off(), m([57, 60, 64], 0.64), off(),
        m([53, 57, 60], 0.82), off(), off(), off(),
        m([55, 59, 62], 0.84), off(), m([55, 59, 62], 0.62), off(),
        m([52, 55, 59], 0.8), off(), off(), off(),
      ],
      bass: [
        m([45], 0.9), m([45], 0.7), m([45], 0.8), m([45], 0.7),
        m([41], 0.9), m([41], 0.7), m([41], 0.8), m([41], 0.7),
        m([43], 0.9), m([43], 0.7), m([43], 0.8), m([43], 0.7),
        m([40], 0.9), m([40], 0.7), m([43], 0.8), m([45], 0.76),
      ],
      drums: [
        d('kick+hat', 0.95), off(), d('hat', 0.65), off(),
        d('snare+hat', 0.94), off(), d('hat', 0.65), off(),
        d('kick+hat', 0.95), off(), d('hat', 0.65), d('kick', 0.66),
        d('snare+hat', 0.95), off(), d('hat', 0.65), d('clap', 0.6),
      ],
      guitar: [
        m([69], 0.78), off(), m([72], 0.75), m([76], 0.8),
        off(), m([72], 0.7), m([69], 0.75), off(),
        m([67], 0.76), off(), m([71], 0.74), m([74], 0.8),
        off(), m([76], 0.82), off(), m([72], 0.72),
      ],
    },
  },
  {
    id: 'acoustic-pop',
    index: '04',
    name: { en: 'Acoustic Pop Session', ne: 'एकस्टिक पप सेसन' },
    subtitle: {
      en: 'Bright grand piano, upright bass, tight studio kit & folk strums',
      ne: 'ब्राइट ग्रान्ड पियानो, बास, स्टुडियो ड्रम्स र फोक गिटार',
    },
    bpm: 98,
    swing: 0.06,
    keyLabel: 'G Major',
    world: 'alpine',
    macros: { cutoff: 9800, resonance: 1.2, warmth: 0.25, space: 0.38, detune: 5 },
    tracks: {
      piano: [
        m([55, 59, 62], 0.86), off(), off(), m([55, 59, 62], 0.66),
        off(), off(), m([50, 54, 57], 0.8), off(),
        m([52, 55, 59], 0.84), off(), off(), m([52, 55, 59], 0.64),
        m([48, 52, 55], 0.82), off(), m([50, 54, 57], 0.75), off(),
      ],
      bass: [
        m([43], 0.88), off(), off(), m([43], 0.66),
        off(), off(), m([38], 0.84), off(),
        m([40], 0.86), off(), off(), off(),
        m([36], 0.86), off(), m([38], 0.8), off(),
      ],
      drums: [
        d('kick+hat', 0.9), off(), d('hat', 0.6), off(),
        d('snare+hat', 0.86), off(), d('hat', 0.58), d('kick', 0.62),
        d('kick+hat', 0.88), d('kick', 0.66), d('hat', 0.6), off(),
        d('snare+hat', 0.88), off(), d('hat', 0.58), d('hat', 0.5),
      ],
      guitar: [
        m([62, 67], 0.76), off(), m([71], 0.72), m([67], 0.66),
        m([62, 66], 0.74), off(), m([69], 0.72), off(),
        m([64, 67], 0.76), off(), m([71], 0.72), m([67], 0.66),
        m([60, 64], 0.78), off(), m([66, 69], 0.74), off(),
      ],
    },
  },
  {
    id: 'neosoul-groove',
    index: '05',
    name: { en: 'Crimson Neo-Soul', ne: 'क्रिमसन नियो-सोल' },
    subtitle: {
      en: 'Extended 9th chords, pocket bass, swung drums & jazz guitar licks',
      ne: 'सोलफुल पियानो कर्ड, पकेट बास, स्विङ ड्रम्स र ज्याज गिटार',
    },
    bpm: 90,
    swing: 0.22,
    keyLabel: 'Eb Major',
    world: 'crimson',
    macros: { cutoff: 5400, resonance: 2.1, warmth: 0.55, space: 0.48, detune: 9 },
    tracks: {
      piano: [
        m([51, 55, 58, 62], 0.84), off(), m([51, 55, 58, 62], 0.58), off(),
        off(), m([53, 56, 60, 63], 0.78), off(), off(),
        m([55, 58, 62, 65], 0.84), off(), off(), m([56, 60, 63, 67], 0.76),
        off(), m([53, 58, 60, 65], 0.8), off(), off(),
      ],
      bass: [
        m([39], 0.9), off(), off(), m([41], 0.74),
        off(), m([43], 0.82), off(), m([39], 0.68),
        m([44], 0.88), off(), off(), m([43], 0.72),
        m([41], 0.84), off(), m([46], 0.78), off(),
      ],
      drums: [
        d('kick+hat', 0.9), off(), d('hat', 0.52), d('kick', 0.64),
        d('snare+hat', 0.86), off(), d('hat', 0.56), off(),
        d('kick+hat', 0.84), off(), d('kick', 0.7), d('hat', 0.55),
        d('snare+hat', 0.88), off(), d('clap', 0.58), d('hat', 0.52),
      ],
      guitar: [
        off(), m([67, 70], 0.72), off(), m([74], 0.76),
        off(), off(), m([72], 0.7), m([70], 0.66),
        off(), m([68, 72], 0.75), off(), m([75], 0.78),
        off(), m([72], 0.7), m([70], 0.68), off(),
      ],
    },
  },
];

export const INSTRUMENT_META: Record<
  InstrumentId,
  { label: { en: string; ne: string }; color: string; short: string }
> = {
  piano: {
    label: { en: 'Piano', ne: 'पियानो' },
    color: '#48634B',
    short: 'Keys',
  },
  bass: {
    label: { en: 'Bass', ne: 'बास' },
    color: '#2B6CB0',
    short: 'Sub',
  },
  drums: {
    label: { en: 'Drums', ne: 'ड्रम्स' },
    color: '#B85D19',
    short: 'Kit',
  },
  guitar: {
    label: { en: 'Guitar', ne: 'गिटार' },
    color: '#9E1B22',
    short: 'Strings',
  },
};

export const UI_COPY = {
  en: {
    navShowcase: 'VFX Reel',
    navCompare: 'Grade',
    navGallery: 'Frames',
    navStudio: 'Analog Lab',
    navContact: 'Contact',
    studioDrawerBtn: 'Studio Session',
    heroKicker: 'Alex Shreesh · Producer · Vocalist · Visual Director',
    heroTitle: 'Sound, light, and living frames.',
    heroSub:
      'An interactive creative universe combining Alex Shreesh’s vocal studio photography, procedural VFX reels, and a live 5-genre Analog Lab workstation where Piano, Bass, Drums, and Guitar perform together.',
    heroCtaPrimary: 'Open Analog Lab',
    heroCtaSecondary: 'Explore VFX Reel',
    worldLabel: 'World Palette',
    metricGenres: '5 Genres',
    metricGenresLabel: 'Analog Lab Sessions',
    metricStems: '4 Instruments',
    metricStemsLabel: 'Piano · Bass · Drums · Guitar',
    metricSteps: '16 Steps',
    metricStepsLabel: 'Live DAW Sequencer',
    metricVfx: '4 VFX Worlds',
    metricVfxLabel: 'WebGL & Motion Reels',
    autoReelPlay: 'Auto Reel',
    autoReelPause: 'Pause Reel',
    expandLightbox: 'Fullscreen VFX',
    compareTitle: 'Raw lens to graded motion.',
    compareSub:
      'Scrub between the ungraded camera frame and the custom color-graded VFX pass across every scene.',
    compareRaw: 'Raw Frame',
    compareVfx: 'VFX Graded',
    galleryTitle: 'Every frame, every format.',
    gallerySub:
      'Inspect all four scenes across cinema widescreen, editorial studio, album cover square, and vertical social reels.',
    dawSectionTitle: 'Analog Lab & Pro Mixing Console',
    dawSectionSub:
      'Select any of the five genre presets to play Piano, Bass, Drums, and Guitar together in real time. Shape analog warmth, edit the 16-step grid, and balance stems on the console.',
    contactTitle: 'Book a studio session.',
    contactSub:
      'Available for vocal production, film scoring, custom Analog Lab sound design, and visual direction.',
    copyEmail: 'Copy Email',
    emailCopied: 'Copied!',
    sendMessage: 'Send Inquiry',
    inquirySent: 'Message ready — thank you!',
    footerTag: 'Sonic Studio & Visual Lab · Worldwide',
  },
  ne: {
    navShowcase: 'VFX रिल',
    navCompare: 'ग्रेडिङ',
    navGallery: 'फ्रेमहरू',
    navStudio: 'एनालग ल्याब',
    navContact: 'सम्पर्क',
    studioDrawerBtn: 'स्टुडियो सेसन',
    heroKicker: 'एलेक्स श्रीश · म्युजिक प्रोड्युसर · भोकलिस्ट · भिजुअल डाइरेक्टर',
    heroTitle: 'ध्वनि, प्रकाश र जीवन्त फ्रेमहरू।',
    heroSub:
      'एलेक्स श्रीशका स्टुडियो तथा पोर्ट्रेट तस्बिरहरू, आधुनिक VFX एनिमेसन र ५ वटा छुट्टाछुट्टै जनरामा पियानो, बास, ड्रम्स र गिटार एकैसाथ बज्ने लाइभ एनालग ल्याब DAW स्टुडियो।',
    heroCtaPrimary: 'एनालग ल्याब खोल्नुहोस्',
    heroCtaSecondary: 'VFX रिल हेर्नुहोस्',
    worldLabel: 'रङ संसार',
    metricGenres: '५ जनरा',
    metricGenresLabel: 'एनालग ल्याब सेसनहरू',
    metricStems: '४ बाजाहरू',
    metricStemsLabel: 'पियानो · बास · ड्रम्स · गिटार',
    metricSteps: '१६ स्टेप',
    metricStepsLabel: 'लाइभ DAW सिक्वेन्सर',
    metricVfx: '४ VFX संसार',
    metricVfxLabel: 'WebGL र मोसन रिल',
    autoReelPlay: 'अटो रिल',
    autoReelPause: 'रोक्नुहोस्',
    expandLightbox: 'फुलस्क्रिन VFX',
    compareTitle: 'रअ क्यामेरादेखि VFX ग्रेडिङसम्म।',
    compareSub:
      'हरेक तस्बिरको प्राकृतिक फ्रेम र कस्टम कलर-ग्रेडेड VFX पासबीच स्लाइडर सारेर तुलना गर्नुहोस्।',
    compareRaw: 'रअ फ्रेम',
    compareVfx: 'VFX ग्रेडेड',
    galleryTitle: 'हरेक फ्रेम, हरेक साइजमा।',
    gallerySub:
      'सिनेमा वाइडस्क्रिन (16:9), स्टुडियो (4:3), एल्बम कभर (1:1) र भर्टिकल रिल (9:16) साइजमा सबै तस्बिरहरू हेर्नुहोस्।',
    dawSectionTitle: 'एनालग ल्याब र प्रो मिक्सिङ कन्सोल',
    dawSectionSub:
      'तलका ५ जनरा प्रिसेटमध्ये कुनै एक छान्नुहोस् र पियानो, बास, ड्रम्स र गिटार एकैसाथ बजाउनुहोस्। स्टेप सिक्वेन्सर र मिक्सिङ कन्सोलबाट हरेक बाजाको ध्वनि नियन्त्रण गर्नुहोस्।',
    contactTitle: 'स्टुडियो सेसन बुक गर्नुहोस्।',
    contactSub:
      'भोकल रेकर्डिङ, म्युजिक प्रोडक्सन, साउन्ड डिजाइन र भिजुअल डाइरेक्सनका लागि सम्पर्क गर्नुहोस्।',
    copyEmail: 'इमेल कपी गर्नुहोस्',
    emailCopied: 'कपी भयो!',
    sendMessage: 'सन्देश पठाउनुहोस्',
    inquirySent: 'सन्देश पठाइयो — धन्यवाद!',
    footerTag: 'सोनिक स्टुडियो र भिजुअल ल्याब',
  },
} as const;
