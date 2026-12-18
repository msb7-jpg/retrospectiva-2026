import { ChevronDown, ChevronUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import cinemaRaw from '../content/cinema.json';
import configRaw from '../content/config.json';
import futureRaw from '../content/future.json';
import musicRaw from '../content/music.json';
import quizRaw from '../content/quiz.json';
import timelineRaw from '../content/timeline.json';
import wrappedRaw from '../content/wrapped.json';
import { MusicPill } from './components/MusicPill';
import { PasscodeGate } from './components/PasscodeGate';
import { PhotoLightbox, type LightboxPhoto } from './components/PhotoLightbox';
import { ProgressBar } from './components/ProgressBar';
import { CinemaSlide } from './components/slides/CinemaSlide';
import { ClosingSlide } from './components/slides/ClosingSlide';
import { FutureSlide } from './components/slides/FutureSlide';
import { InlineQuizSlide } from './components/slides/InlineQuizSlide';
import { OpeningSlide } from './components/slides/OpeningSlide';
import { OriginSlide } from './components/slides/OriginSlide';
import { QuizDeckSlide } from './components/slides/QuizDeckSlide';
import { TimelineSlide } from './components/slides/TimelineSlide';
import { WrappedSlide } from './components/slides/WrappedSlide';
import { audioEngine } from './lib/audioEngine';
import type {
  CinemaData,
  FutureData,
  MusicTrack,
  QuizQuestion,
  SiteConfig,
  ThemeMode,
  TimelineItem,
  WrappedData,
} from './types/content';

const config = configRaw as SiteConfig;
const musicTracks = musicRaw as MusicTrack[];
const wrappedData = wrappedRaw as WrappedData;
const timelineItems = timelineRaw as TimelineItem[];
const cinemaData = cinemaRaw as CinemaData;
const quizQuestions = quizRaw as QuizQuestion[];
const futureData = futureRaw as FutureData;

interface SlideMeta {
  id: string;
  actIndex: number;
  actLabel: string;
  theme: ThemeMode;
  themeColor: string;
  musicId: string;
}

interface PersistedState {
  inlineAnswer: number | null;
  presenceRevealed: boolean;
  quizAnswers: Record<string, number>;
  quizStep: number;
  passcodeUnlocked: boolean;
}

const TOTAL_ACTS = 6;
const STORAGE_KEY = 'discovery-day-state-v1';

const INLINE_QUESTION =
  quizQuestions.find((q) => q.placement === 'inline-origin') ?? null;
const DECK_QUESTIONS = quizQuestions.filter((q) => q.placement !== 'inline-origin');

function buildSlides(): SlideMeta[] {
  const list: SlideMeta[] = [
    {
      id: 'opening',
      actIndex: 0,
      actLabel: `${config.coupleNames} · ${config.year}`,
      theme: 'light',
      themeColor: '#FAF6F0',
      musicId: config.origin.musicId,
    },
    {
      id: 'origin',
      actIndex: 0,
      actLabel: 'Ato I · A Origem',
      theme: 'light',
      themeColor: '#FAF6F0',
      musicId: config.origin.musicId,
    },
  ];

  if (INLINE_QUESTION) {
    list.push({
      id: `inline-${INLINE_QUESTION.id}`,
      actIndex: 0,
      actLabel: 'Ato I · Primeira Memória',
      theme: 'dark',
      themeColor: '#171412',
      musicId: config.origin.musicId,
    });
  }

  for (const card of wrappedData.cards) {
    list.push({
      id: `wrapped-${card.id}`,
      actIndex: 1,
      actLabel: 'Ato II · Wrapped 2026',
      theme: 'dark',
      themeColor: '#171412',
      musicId: wrappedData.musicId,
    });
  }

  for (const item of timelineItems) {
    const theme = item.theme ?? 'light';
    list.push({
      id: `timeline-${item.id}`,
      actIndex: 2,
      actLabel: 'Ato III · Linha do Tempo',
      theme,
      themeColor: theme === 'dark' ? '#171412' : '#FAF6F0',
      musicId: item.musicId,
    });
  }

  list.push({
    id: 'cinema',
    actIndex: 3,
    actLabel: 'Ato IV · Nosso Cinema',
    theme: 'dark',
    themeColor: '#171412',
    musicId: cinemaData.musicId,
  });

  list.push({
    id: 'quiz-deck',
    actIndex: 4,
    actLabel: 'Ato V · Quiz do Casal',
    theme: 'light',
    themeColor: '#F2EAE0',
    musicId: 'quiz',
  });

  list.push({
    id: 'future',
    actIndex: 5,
    actLabel: 'Ato VI · Próximos Capítulos',
    theme: 'dark',
    themeColor: '#171412',
    musicId: futureData.musicId,
  });

  list.push({
    id: 'closing',
    actIndex: 5,
    actLabel: 'Ato VI · Carta Final',
    theme: 'light',
    themeColor: '#FAF6F0',
    musicId: config.closing.musicId,
  });

  return list;
}

const SLIDES = buildSlides();

function readPersistedState(): PersistedState {
  const defaults: PersistedState = {
    inlineAnswer: null,
    presenceRevealed: false,
    quizAnswers: {},
    quizStep: 0,
    passcodeUnlocked: !config.passcode.enabled,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      inlineAnswer:
        typeof parsed.inlineAnswer === 'number' ? parsed.inlineAnswer : null,
      presenceRevealed: Boolean(parsed.presenceRevealed),
      quizAnswers:
        parsed.quizAnswers && typeof parsed.quizAnswers === 'object'
          ? parsed.quizAnswers
          : {},
      quizStep: typeof parsed.quizStep === 'number' ? parsed.quizStep : 0,
      passcodeUnlocked:
        !config.passcode.enabled || Boolean(parsed.passcodeUnlocked),
    };
  } catch {
    return defaults;
  }
}

function getInitialUrlSlideIndex(): number {
  if (typeof window === 'undefined') return 0;
  const slideParam = new URLSearchParams(window.location.search).get('s');
  if (!slideParam) return 0;
  const idx = SLIDES.findIndex((s) => s.id === slideParam);
  return idx >= 0 ? idx : 0;
}

export function App() {
  const initialPersisted = useMemo(() => readPersistedState(), []);
  const initialUrlIndex = useMemo(() => getInitialUrlSlideIndex(), []);

  const [gateUnlocked, setGateUnlocked] = useState(
    initialPersisted.passcodeUnlocked
  );
  const [activeIndex, setActiveIndex] = useState(initialUrlIndex);
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  const [inlineAnswer, setInlineAnswer] = useState<number | null>(
    initialPersisted.inlineAnswer
  );
  const [presenceRevealed, setPresenceRevealed] = useState<boolean>(
    initialPersisted.presenceRevealed
  );
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>(
    initialPersisted.quizAnswers
  );
  const [quizStep, setQuizStep] = useState<number>(initialPersisted.quizStep);

  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxPhoto | null>(null);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hasRestoredUrlRef = useRef(false);

  useEffect(() => {
    audioEngine.configure(musicTracks);
  }, []);

  // Persist progress in sessionStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        inlineAnswer,
        presenceRevealed,
        quizAnswers,
        quizStep,
        passcodeUnlocked: gateUnlocked,
      };
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [inlineAnswer, presenceRevealed, quizAnswers, quizStep, gateUnlocked]);

  // Restore initial URL slide immediately after gate unlocks
  useEffect(() => {
    if (!gateUnlocked || hasRestoredUrlRef.current) return;
    hasRestoredUrlRef.current = true;

    if (initialUrlIndex > 0) {
      const scroller = scrollerRef.current;
      const targetEl = slideRefs.current[initialUrlIndex];
      if (scroller && targetEl) {
        scroller.style.scrollBehavior = 'auto';
        scroller.scrollTop = targetEl.offsetTop;
        requestAnimationFrame(() => {
          scroller.style.scrollBehavior = '';
        });
      }
      setActiveIndex(initialUrlIndex);
    }
  }, [gateUnlocked, initialUrlIndex]);

  // Sync active slide ID to URL query parameter without polluting history
  useEffect(() => {
    if (!gateUnlocked || !hasRestoredUrlRef.current) return;
    const current = SLIDES[activeIndex];
    if (!current) return;

    const url = new URL(window.location.href);
    if (activeIndex === 0) {
      if (!url.searchParams.has('s')) return;
      url.searchParams.delete('s');
    } else {
      if (url.searchParams.get('s') === current.id) return;
      url.searchParams.set('s', current.id);
    }
    window.history.replaceState(null, '', url.toString());
  }, [activeIndex, gateUnlocked]);

  const scrollToSlide = useCallback((index: number) => {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, index));
    const el = slideRefs.current[clamped];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const jumpToAct = useCallback(
    (actIndex: number) => {
      const targetIdx = SLIDES.findIndex((s) => s.actIndex === actIndex);
      if (targetIdx >= 0) {
        scrollToSlide(targetIdx);
      }
    },
    [scrollToSlide]
  );

  // Observe visible slide
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root || !gateUnlocked) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const idx = Number((entry.target as HTMLElement).dataset.slideIndex);
            if (!Number.isNaN(idx)) {
              setActiveIndex(idx);
            }
          }
        }
      },
      { root, threshold: [0.55] }
    );

    for (const el of slideRefs.current) {
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [gateUnlocked]);

  // Trigger audio crossfade (180ms settle debounce) + preload next track
  useEffect(() => {
    const current = SLIDES[activeIndex];
    if (!current) return;

    const nextWithDifferentMusic = SLIDES.slice(activeIndex + 1).find(
      (s) => s.musicId && s.musicId !== current.musicId
    );
    if (nextWithDifferentMusic) {
      audioEngine.preloadTrack(nextWithDifferentMusic.musicId);
    }

    if (!audioUnlocked || !current.musicId) return;

    const timer = window.setTimeout(() => {
      audioEngine.playTrack(current.musicId);
    }, 180);

    return () => window.clearTimeout(timer);
  }, [activeIndex, audioUnlocked]);

  // Sync browser chrome / theme-color with active slide palette
  const currentMeta = SLIDES[activeIndex] ?? SLIDES[0];

  useEffect(() => {
    const targetColor = gateUnlocked ? currentMeta.themeColor : '#FAF6F0';

    const syncColors = () => {
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', targetColor);
      }

      const isMobileViewport = window.innerWidth < 640;
      const bodyBg = isMobileViewport ? targetColor : '#EFE8DE';
      document.documentElement.style.backgroundColor = bodyBg;
      document.body.style.backgroundColor = bodyBg;
    };

    syncColors();
    window.addEventListener('resize', syncColors);
    return () => window.removeEventListener('resize', syncColors);
  }, [currentMeta.themeColor, gateUnlocked]);

  // Keyboard support for desktop preview
  useEffect(() => {
    if (!gateUnlocked || lightboxPhoto !== null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        scrollToSlide(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToSlide(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gateUnlocked, activeIndex, scrollToSlide, lightboxPhoto]);

  const handleUnlockCurrentAudio = useCallback(() => {
    if (audioUnlocked) return;
    const trackId = SLIDES[activeIndex]?.musicId ?? config.origin.musicId;
    setAudioUnlocked(true);
    audioEngine.unlock(trackId);
  }, [activeIndex, audioUnlocked]);

  const handleStart = () => {
    setAudioUnlocked(true);
    audioEngine.unlock(SLIDES[1]?.musicId ?? config.origin.musicId);
    scrollToSlide(1);
  };

  const handleResetQuiz = () => {
    setQuizAnswers({});
    setQuizStep(0);
    setInlineAnswer(null);
  };

  const slidesInCurrentAct = SLIDES.filter((s) => s.actIndex === currentMeta.actIndex);
  const posInAct = slidesInCurrentAct.findIndex((s) => s.id === currentMeta.id);
  const actProgress =
    slidesInCurrentAct.length > 0 ? (posInAct + 1) / slidesInCurrentAct.length : 1;

  const pendingTrack = !audioUnlocked
    ? audioEngine.getTrack(currentMeta.musicId)
    : null;

  let slideCursor = 0;

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center sm:bg-[#E8DFD3]">
      {/* Mobile-first phone viewport container */}
      <main
        onClick={() => {
          if (gateUnlocked && activeIndex > 0 && !audioUnlocked) {
            handleUnlockCurrentAudio();
          }
        }}
        className="relative h-[100dvh] w-full max-w-[440px] overflow-hidden bg-[#FAF6F0] shadow-2xl sm:h-[min(92dvh,860px)] sm:rounded-[38px] sm:border sm:border-[#221D1A]/10"
      >
        {!gateUnlocked ? (
          <PasscodeGate
            coupleNames={config.coupleNames}
            question={config.passcode.question}
            hint={config.passcode.hint}
            expectedCode={config.passcode.code}
            onUnlock={() => setGateUnlocked(true)}
          />
        ) : (
          <>
            {activeIndex > 0 && (
              <ProgressBar
                totalActs={TOTAL_ACTS}
                currentAct={currentMeta.actIndex}
                actProgress={actProgress}
                actLabel={currentMeta.actLabel}
                theme={currentMeta.theme}
                onJumpToAct={jumpToAct}
              />
            )}

            <div
              ref={scrollerRef}
              className="story-scroller no-scrollbar h-full w-full"
            >
              {/* Slide 0: Opening */}
              {(() => {
                const idx = slideCursor++;
                return (
                  <div
                    key="opening"
                    data-slide-index={idx}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                  >
                    <OpeningSlide config={config} onStart={handleStart} />
                  </div>
                );
              })()}

              {/* Slide 1: Origin */}
              {(() => {
                const idx = slideCursor++;
                return (
                  <div
                    key="origin"
                    data-slide-index={idx}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                  >
                    <OriginSlide
                      origin={config.origin}
                      isActive={activeIndex === idx}
                      onNext={() => scrollToSlide(idx + 1)}
                      onOpenPhoto={setLightboxPhoto}
                    />
                  </div>
                );
              })()}

              {/* Slide 2: Inline B&W -> Color Question */}
              {INLINE_QUESTION &&
                (() => {
                  const idx = slideCursor++;
                  return (
                    <div
                      key={`inline-${INLINE_QUESTION.id}`}
                      data-slide-index={idx}
                      ref={(el) => {
                        slideRefs.current[idx] = el;
                      }}
                    >
                      <InlineQuizSlide
                        question={INLINE_QUESTION}
                        selectedOption={inlineAnswer}
                        onSelectOption={(opt) => setInlineAnswer(opt)}
                        onNext={() => scrollToSlide(idx + 1)}
                        onOpenPhoto={setLightboxPhoto}
                      />
                    </div>
                  );
                })()}

              {/* Act II: Wrapped 2026 Cards */}
              {wrappedData.cards.map((card) => {
                const idx = slideCursor++;
                const isPresence = card.kind === 'presence';
                return (
                  <div
                    key={`wrapped-${card.id}`}
                    data-slide-index={idx}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                  >
                    <WrappedSlide
                      card={card}
                      periodLabel={wrappedData.periodLabel}
                      isActive={activeIndex === idx}
                      revealedSecret={isPresence ? presenceRevealed : undefined}
                      onRevealSecret={
                        isPresence ? () => setPresenceRevealed(true) : undefined
                      }
                    />
                  </div>
                );
              })}

              {/* Act III: 2026 Timeline */}
              {timelineItems.map((item, tIdx) => {
                const idx = slideCursor++;
                return (
                  <div
                    key={`timeline-${item.id}`}
                    data-slide-index={idx}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                  >
                    <TimelineSlide
                      item={item}
                      index={tIdx}
                      total={timelineItems.length}
                      isNearActive={Math.abs(activeIndex - idx) <= 1}
                      onOpenPhoto={setLightboxPhoto}
                    />
                  </div>
                );
              })}

              {/* Act IV: Nosso Cinema 2026 */}
              {(() => {
                const idx = slideCursor++;
                return (
                  <div
                    key="cinema"
                    data-slide-index={idx}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                  >
                    <CinemaSlide
                      cinema={cinemaData}
                      isActive={activeIndex === idx}
                      isNearActive={Math.abs(activeIndex - idx) <= 1}
                      lightboxOpen={lightboxPhoto !== null}
                      onOpenPhoto={setLightboxPhoto}
                    />
                  </div>
                );
              })()}

              {/* Act V: Quiz Deck */}
              {(() => {
                const idx = slideCursor++;
                return (
                  <div
                    key="quiz-deck"
                    data-slide-index={idx}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                  >
                    <QuizDeckSlide
                      questions={DECK_QUESTIONS}
                      inlineAnswered={inlineAnswer !== null}
                      inlineScore={
                        INLINE_QUESTION && inlineAnswer === INLINE_QUESTION.correctIndex
                          ? 1
                          : 0
                      }
                      step={quizStep}
                      answers={quizAnswers}
                      onChangeProgress={(nextStep, nextAnswers) => {
                        setQuizStep(nextStep);
                        setQuizAnswers(nextAnswers);
                      }}
                      onResetAll={handleResetQuiz}
                      onContinue={() => scrollToSlide(idx + 1)}
                      onOpenPhoto={setLightboxPhoto}
                    />
                  </div>
                );
              })()}

              {/* Act VI: Future Chapters */}
              {(() => {
                const idx = slideCursor++;
                return (
                  <div
                    key="future"
                    data-slide-index={idx}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                  >
                    <FutureSlide future={futureData} />
                  </div>
                );
              })()}

              {/* Act VI: Closing Letter */}
              {(() => {
                const idx = slideCursor++;
                return (
                  <div
                    key="closing"
                    data-slide-index={idx}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                  >
                    <ClosingSlide
                      config={config}
                      isActive={activeIndex === idx}
                      onRestart={() => scrollToSlide(0)}
                      onJumpToQuiz={() => jumpToAct(4)}
                    />
                  </div>
                );
              })()}
            </div>

            {activeIndex > 0 && (
              <MusicPill
                theme={currentMeta.theme}
                pendingTrack={pendingTrack}
                onUnlockAudio={handleUnlockCurrentAudio}
              />
            )}

            <PhotoLightbox
              photo={lightboxPhoto}
              onClose={() => setLightboxPhoto(null)}
            />
          </>
        )}
      </main>

      {/* Subtle desktop-only navigation helpers outside phone frame */}
      {gateUnlocked && (
        <div className="ml-5 hidden flex-col gap-2 sm:flex">
          <button
            type="button"
            aria-label="Slide anterior"
            disabled={activeIndex === 0}
            onClick={() => scrollToSlide(activeIndex - 1)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#221D1A]/12 bg-white/80 text-[#221D1A] shadow-xs transition hover:bg-white disabled:opacity-30"
          >
            <ChevronUp className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Próximo slide"
            disabled={activeIndex === SLIDES.length - 1}
            onClick={() => scrollToSlide(activeIndex + 1)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#221D1A]/12 bg-white/80 text-[#221D1A] shadow-xs transition hover:bg-white disabled:opacity-30"
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
