import { ChevronDown, ChevronUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

const TOTAL_ACTS = 5;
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
    id: 'quiz-deck',
    actIndex: 3,
    actLabel: 'Ato IV · Quiz do Casal',
    theme: 'light',
    themeColor: '#F2EAE0',
    musicId: 'quiz',
  });

  list.push({
    id: 'future',
    actIndex: 4,
    actLabel: 'Ato V · Próximos Capítulos',
    theme: 'dark',
    themeColor: '#171412',
    musicId: futureData.musicId,
  });

  list.push({
    id: 'closing',
    actIndex: 4,
    actLabel: 'Ato V · Carta Final',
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

  const presenceSlideIndex = useMemo(
    () => SLIDES.findIndex((s) => s.id === 'wrapped-presence'),
    []
  );
  const quizDeckSlideIndex = useMemo(
    () => SLIDES.findIndex((s) => s.id === 'quiz-deck'),
    []
  );

  const [gateUnlocked, setGateUnlocked] = useState(
    initialPersisted.passcodeUnlocked
  );
  const [activeIndex, setActiveIndex] = useState(initialUrlIndex);
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  const [inlineAnswer, setInlineAnswer] = useState<number | null>(
    initialPersisted.inlineAnswer
  );
  const [presenceRevealed, setPresenceRevealed] = useState<boolean>(
    initialPersisted.presenceRevealed ||
      (presenceSlideIndex >= 0 && initialUrlIndex > presenceSlideIndex)
  );
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>(
    initialPersisted.quizAnswers
  );
  const [quizStep, setQuizStep] = useState<number>(initialPersisted.quizStep);
  const [bypassedBeforeIndex, setBypassedBeforeIndex] = useState<number>(
    initialUrlIndex
  );

  const [gateNudgeKey, setGateNudgeKey] = useState(0);
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxPhoto | null>(null);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hasRestoredUrlRef = useRef(false);
  const lastNudgeAtRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);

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

  const quizDeckFinished = quizStep >= DECK_QUESTIONS.length;

  const isSlideGatePending = useCallback(
    (slideId: string, idx: number): boolean => {
      if (idx < bypassedBeforeIndex) return false;
      if (INLINE_QUESTION && slideId === `inline-${INLINE_QUESTION.id}`) {
        return inlineAnswer === null;
      }
      if (slideId === 'wrapped-presence') {
        return !presenceRevealed;
      }
      if (slideId === 'quiz-deck') {
        return !quizDeckFinished;
      }
      return false;
    },
    [bypassedBeforeIndex, inlineAnswer, presenceRevealed, quizDeckFinished]
  );

  const firstLockedIndex = useMemo(() => {
    const found = SLIDES.findIndex((s, idx) => isSlideGatePending(s.id, idx));
    return found === -1 ? SLIDES.length - 1 : found;
  }, [isSlideGatePending]);

  const isCurrentSlideLocked = useMemo(() => {
    const current = SLIDES[activeIndex];
    if (!current) return false;
    return activeIndex === firstLockedIndex && isSlideGatePending(current.id, activeIndex);
  }, [activeIndex, firstLockedIndex, isSlideGatePending]);

  const triggerNudge = useCallback(() => {
    const now = performance.now();
    if (now - lastNudgeAtRef.current < 450) return;
    lastNudgeAtRef.current = now;
    setGateNudgeKey((k) => k + 1);
  }, []);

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

  const scrollToSlide = useCallback(
    (index: number) => {
      if (index > firstLockedIndex) {
        triggerNudge();
        const lockEl = slideRefs.current[firstLockedIndex];
        lockEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const clamped = Math.max(0, Math.min(SLIDES.length - 1, index));
      const el = slideRefs.current[clamped];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [firstLockedIndex, triggerNudge]
  );

  const jumpToAct = useCallback(
    (actIndex: number) => {
      const targetIdx = SLIDES.findIndex((s) => s.actIndex === actIndex);
      if (targetIdx < 0) return;
      if (targetIdx > firstLockedIndex) {
        triggerNudge();
        return;
      }
      scrollToSlide(targetIdx);
    },
    [firstLockedIndex, scrollToSlide, triggerNudge]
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

  // Enforce forward scroll lock on wheel, touch, and scroll position
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !gateUnlocked) return;

    const onWheel = (e: WheelEvent) => {
      if (activeIndex >= firstLockedIndex && e.deltaY > 0) {
        const currentSlide = SLIDES[firstLockedIndex];
        if (currentSlide && isSlideGatePending(currentSlide.id, firstLockedIndex)) {
          e.preventDefault();
          triggerNudge();
        }
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchStartYRef.current === null) return;
      const currentY = e.touches[0]?.clientY;
      if (currentY === undefined) return;
      const deltaY = touchStartYRef.current - currentY; // > 0 means swiping up (scrolling down)

      if (activeIndex >= firstLockedIndex && deltaY > 10) {
        const currentSlide = SLIDES[firstLockedIndex];
        if (currentSlide && isSlideGatePending(currentSlide.id, firstLockedIndex)) {
          e.preventDefault();
          triggerNudge();
        }
      }
    };

    const onScroll = () => {
      const currentSlide = SLIDES[firstLockedIndex];
      if (!currentSlide || !isSlideGatePending(currentSlide.id, firstLockedIndex)) {
        return;
      }
      const maxTop = slideRefs.current[firstLockedIndex]?.offsetTop;
      if (maxTop !== undefined && scroller.scrollTop > maxTop + 2) {
        scroller.scrollTop = maxTop;
        triggerNudge();
      }
    };

    scroller.addEventListener('wheel', onWheel, { passive: false });
    scroller.addEventListener('touchstart', onTouchStart, { passive: true });
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    scroller.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      scroller.removeEventListener('wheel', onWheel);
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('scroll', onScroll);
    };
  }, [activeIndex, firstLockedIndex, gateUnlocked, isSlideGatePending, triggerNudge]);

  // Trigger audio crossfade + preload next track when active slide changes
  useEffect(() => {
    const current = SLIDES[activeIndex];
    if (!current) return;

    if (audioUnlocked && current.musicId) {
      audioEngine.playTrack(current.musicId);
    }

    const nextWithDifferentMusic = SLIDES.slice(activeIndex + 1).find(
      (s) => s.musicId && s.musicId !== current.musicId
    );
    if (nextWithDifferentMusic) {
      audioEngine.preloadTrack(nextWithDifferentMusic.musicId);
    }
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
    if (quizDeckSlideIndex >= 0) {
      setBypassedBeforeIndex((prev) => Math.max(prev, quizDeckSlideIndex));
    }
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
                dimmed={isCurrentSlideLocked}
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
                        nudgeKey={activeIndex === idx ? gateNudgeKey : 0}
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
                      nudgeKey={isPresence && activeIndex === idx ? gateNudgeKey : 0}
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

              {/* Act IV: Quiz Deck */}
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
                      nudgeKey={activeIndex === idx ? gateNudgeKey : 0}
                    />
                  </div>
                );
              })()}

              {/* Act V: Future Chapters */}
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

              {/* Act V: Closing Letter */}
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
                      onJumpToQuiz={() => jumpToAct(3)}
                    />
                  </div>
                );
              })()}
            </div>

            {activeIndex > 0 && (
              <MusicPill
                theme={currentMeta.theme}
                dimmed={isCurrentSlideLocked}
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
            disabled={activeIndex === SLIDES.length - 1 || isCurrentSlideLocked}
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
