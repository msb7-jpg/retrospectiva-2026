export type ThemeMode = 'light' | 'dark';

export type SynthMood =
  | 'nostalgic'
  | 'upbeat'
  | 'warm'
  | 'romantic'
  | 'playful'
  | 'dreamy';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  file: string | null;
  startTime?: number;
  endTime?: number | null;
  clipStart?: number;
  clipDuration?: number;
  synthMood?: SynthMood;
}

export interface SiteConfig {
  coupleNames: string;
  year: number;
  anniversaryDate: string;
  opening: {
    eyebrow: string;
    title: string;
    subtitle: string;
    description: string;
    ctaLabel: string;
    soundHint: string;
  };
  passcode: {
    enabled: boolean;
    code: string;
    question: string;
    hint: string;
  };
  origin: {
    eyebrow: string;
    dateBadge: string;
    headline: string;
    story: string;
    familyPhoto: string;
    familyCaption: string;
    musicId: string;
  };
  closing: {
    eyebrow: string;
    title: string;
    paragraphs: string[];
    signature: string;
    musicId: string;
  };
}

export interface WrappedPresenceCard {
  id: string;
  kind: 'presence';
  eyebrow: string;
  headline: string;
  bigNumber: number;
  bigSuffix: string;
  subStat: string;
  streak: string;
  secretLabel: string;
  secretReveal: string;
}

export interface WrappedVolumeCard {
  id: string;
  kind: 'volume';
  eyebrow: string;
  headline: string;
  bigNumber: number;
  bigSuffix: string;
  subStat: string;
  split: {
    yasLabel: string;
    yasCount: number;
    yasPercent: number;
    guelLabel: string;
    guelCount: number;
    guelPercent: number;
  };
  mediaStats: { label: string; value: string }[];
}

export interface WrappedSpeedCard {
  id: string;
  kind: 'speed';
  eyebrow: string;
  headline: string;
  bigNumber: number;
  bigSuffix: string;
  subStat: string;
  bars: { label: string; percent: number; detail: string }[];
  quote: string;
}

export interface WrappedTrademarksCard {
  id: string;
  kind: 'trademarks';
  eyebrow: string;
  headline: string;
  signatureWord: { word: string; count: string; note: string };
  affection: { label: string; count: string }[];
  topEmojis: { emoji: string; count: string }[];
}

export interface WrappedDnaCard {
  id: string;
  kind: 'dna';
  eyebrow: string;
  headline: string;
  topics: { label: string; count: number; max: number }[];
  partnerNote: string;
}

export type WrappedCard =
  | WrappedPresenceCard
  | WrappedVolumeCard
  | WrappedSpeedCard
  | WrappedTrademarksCard
  | WrappedDnaCard;

export interface WrappedData {
  musicId: string;
  periodLabel: string;
  cards: WrappedCard[];
}

export interface TimelineItem {
  id: string;
  photo: string;
  dateLabel: string;
  monthTag: string;
  monthStat?: string;
  title: string;
  caption: string;
  musicId: string;
  theme?: ThemeMode;
  focalPoint?: 'center' | 'top' | 'bottom';
}

export interface QuizQuestion {
  id: string;
  placement: 'inline-origin' | 'quiz';
  question: string;
  photo?: string;
  focalPoint?: 'center' | 'top' | 'bottom';
  grayscaleBeforeAnswer?: boolean;
  options: string[];
  correctIndex: number;
  correctReaction: string;
  wrongReaction: string;
}

export interface FutureChapter {
  id: string;
  title: string;
  yearLabel: string;
  whisperedNote: string;
  photo: string | null;
  palette: [string, string, string];
}

export interface FutureData {
  eyebrow: string;
  title: string;
  subtitle: string;
  musicId: string;
  chapters: FutureChapter[];
}

export interface CinemaMovie {
  id: string;
  title: string;
  dateLabel: string;
  monthShort: string;
  timeLabel?: string;
  venue?: string;
  format?: string;
  poster: string;
}

export interface CinemaData {
  eyebrow: string;
  title: string;
  subtitle: string;
  musicId: string;
  movies: CinemaMovie[];
}
