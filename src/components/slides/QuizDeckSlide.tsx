import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Lock,
  Maximize2,
  RotateCcw,
  Trophy,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { playCelebrationSfx, playCorrectSfx, playWrongSfx } from '../../lib/sfx';
import type { QuizQuestion } from '../../types/content';
import { ConfettiBurst } from '../ConfettiBurst';
import { OptimizedPhoto } from '../OptimizedPhoto';
import type { LightboxPhoto } from '../PhotoLightbox';

interface QuizDeckSlideProps {
  questions: QuizQuestion[];
  inlineScore: number; // 0 or 1 from inline origin question
  inlineAnswered: boolean;
  step: number;
  answers: Record<string, number>;
  onChangeProgress: (nextStep: number, nextAnswers: Record<string, number>) => void;
  onResetAll: () => void;
  onContinue: () => void;
  onOpenPhoto?: (photo: LightboxPhoto) => void;
  nudgeKey?: number;
}

export function QuizDeckSlide({
  questions,
  inlineScore,
  inlineAnswered,
  step,
  answers,
  onChangeProgress,
  onResetAll,
  onContinue,
  onOpenPhoto,
  nudgeKey = 0,
}: QuizDeckSlideProps) {
  const [confettiKey, setConfettiKey] = useState(0);
  const [confettiIntensity, setConfettiIntensity] = useState<'normal' | 'high'>('normal');
  const [wrongShakeKey, setWrongShakeKey] = useState(0);
  const [showWrongFlash, setShowWrongFlash] = useState(false);
  const [nudgeShake, setNudgeShake] = useState(false);

  const finished = step >= questions.length;
  const currentQuestion = questions[step];
  const selected = currentQuestion ? answers[currentQuestion.id] ?? null : null;
  const isAnswered = selected !== null;
  const isCorrect =
    currentQuestion && selected !== null && selected === currentQuestion.correctIndex;

  const deckScore = questions.reduce((acc, q) => {
    return acc + (answers[q.id] === q.correctIndex ? 1 : 0);
  }, 0);

  const totalQuestions = questions.length + (inlineAnswered ? 1 : 0);
  const totalCorrect = deckScore + (inlineAnswered ? inlineScore : 0);
  const scorePct = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

  useEffect(() => {
    if (nudgeKey <= 0 || finished) return;
    setNudgeShake(true);
    const t = window.setTimeout(() => setNudgeShake(false), 450);
    return () => window.clearTimeout(t);
  }, [nudgeKey, finished]);

  const handlePick = (optionIndex: number) => {
    if (!currentQuestion || isAnswered) return;
    const nextAnswers = { ...answers, [currentQuestion.id]: optionIndex };
    onChangeProgress(step, nextAnswers);

    if (optionIndex === currentQuestion.correctIndex) {
      playCorrectSfx();
      setConfettiIntensity('normal');
      setConfettiKey((k) => k + 1);
    } else {
      playWrongSfx();
      setWrongShakeKey((k) => k + 1);
      setShowWrongFlash(true);
      window.setTimeout(() => setShowWrongFlash(false), 450);
    }
  };

  const handleAdvanceQuestion = () => {
    const nextStep = step + 1;
    onChangeProgress(nextStep, answers);
    if (nextStep >= questions.length && scorePct >= 75) {
      playCelebrationSfx();
      setConfettiIntensity('high');
      setConfettiKey((k) => k + 1);
    }
  };

  const handleRestart = () => {
    onResetAll();
  };

  const canOpenLightbox = Boolean(
    currentQuestion?.photo && (!currentQuestion.grayscaleBeforeAnswer || isAnswered)
  );

  const openPhoto = () => {
    if (!currentQuestion?.photo || !canOpenLightbox) return;
    onOpenPhoto?.({
      filename: currentQuestion.photo,
      title: currentQuestion.question,
      subtitle: 'Quiz do Casal',
    });
  };

  return (
    <section className="story-slide paper-grain relative flex flex-col justify-between bg-[#F2EAE0] px-5 pt-16 pb-20 text-[#221D1A]">
      <ConfettiBurst burstKey={confettiKey} intensity={confettiIntensity} />

      {/* Brief red edge flash on wrong answer */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-30 border-4 border-[#D1655B]/70 bg-[#D1655B]/20 transition-opacity duration-450 ${
          showWrongFlash ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {!finished && currentQuestion ? (
        <div className="flex flex-1 flex-col justify-center">
          {/* Header & question dots */}
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#D1655B]">
              Quiz do Casal · {step + 1}/{questions.length}
            </span>
            <div className="flex items-center gap-1">
              {questions.map((q, idx) => (
                <span
                  key={q.id}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === step
                      ? 'w-4 bg-[#D1655B]'
                      : answers[q.id] !== undefined
                        ? 'w-1.5 bg-[#221D1A]/50'
                        : 'w-1.5 bg-[#221D1A]/15'
                  }`}
                />
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentQuestion.id}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.25 }}
              className="mt-3"
            >
              <motion.div
                key={`shake-${wrongShakeKey}`}
                animate={
                  wrongShakeKey > 0 ? { x: [0, -10, 10, -7, 7, -3, 3, 0] } : { x: 0 }
                }
                transition={{ duration: 0.42 }}
              >
                {currentQuestion.photo && (
                  <div
                    role={canOpenLightbox ? 'button' : undefined}
                    tabIndex={canOpenLightbox ? 0 : undefined}
                    aria-label={canOpenLightbox ? 'Abrir foto em tela cheia' : undefined}
                    onClick={canOpenLightbox ? openPhoto : undefined}
                    onKeyDown={(e) => {
                      if (canOpenLightbox && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        openPhoto();
                      }
                    }}
                    className={`relative mb-2.5 h-[22dvh] min-h-[136px] max-h-[190px] w-full overflow-hidden rounded-2xl border border-[#221D1A]/10 bg-white ${
                      canOpenLightbox ? 'cursor-zoom-in' : ''
                    }`}
                  >
                    <OptimizedPhoto
                      filename={currentQuestion.photo}
                      alt="Foto do quiz"
                      className="h-full w-full"
                      focalPoint={currentQuestion.focalPoint ?? 'center'}
                      grayscale={Boolean(currentQuestion.grayscaleBeforeAnswer && !isAnswered)}
                      priority
                    />
                    {currentQuestion.grayscaleBeforeAnswer && !isAnswered && (
                      <div className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-0.5 font-mono text-[10px] text-white">
                        P&amp;B até você responder
                      </div>
                    )}
                    {canOpenLightbox && (
                      <div className="pointer-events-none absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white/90 backdrop-blur-md">
                        <Maximize2 className="h-3.5 w-3.5" />
                      </div>
                    )}
                  </div>
                )}

                <h2
                  className={`font-serif font-medium leading-snug ${
                    currentQuestion.photo ? 'text-[1.15rem]' : 'text-[1.3rem]'
                  }`}
                >
                  {currentQuestion.question}
                </h2>

                <div
                  className={
                    currentQuestion.photo
                      ? 'mt-3 grid grid-cols-2 gap-2'
                      : 'mt-4 space-y-2'
                  }
                >
                  {currentQuestion.options.map((opt, idx) => {
                    const picked = selected === idx;
                    const right = idx === currentQuestion.correctIndex;
                    let classes =
                      'border-[#221D1A]/10 bg-white/85 text-[#221D1A] hover:bg-white';
                    if (isAnswered) {
                      if (right) {
                        classes = 'border-[#3C8E59]/50 bg-[#E4F4E9] text-[#1E5631]';
                      } else if (picked) {
                        classes = 'border-[#D1655B]/60 bg-[#F3DFDC] text-[#8F352E]';
                      } else {
                        classes = 'border-[#221D1A]/6 bg-white/45 text-[#70645D]';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handlePick(idx)}
                        className={`flex w-full items-center justify-between gap-1.5 rounded-2xl border text-left font-medium transition active:scale-[0.99] ${
                          currentQuestion.photo
                            ? 'px-3 py-2.5 text-[13px]'
                            : 'px-4 py-3 text-[13.5px]'
                        } ${classes}`}
                      >
                        <span>{opt}</span>
                        {isAnswered && right && (
                          <Check className="h-4 w-4 shrink-0 text-[#2E7D4B]" />
                        )}
                        {isAnswered && picked && !right && (
                          <X className="h-4 w-4 shrink-0 text-[#D1655B]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-2.5 rounded-2xl border border-[#221D1A]/10 bg-white p-3 shadow-xs"
                  >
                    <p className="text-xs leading-relaxed text-[#221D1A]">
                      {isCorrect
                        ? currentQuestion.correctReaction
                        : currentQuestion.wrongReaction}
                    </p>
                    <button
                      type="button"
                      onClick={handleAdvanceQuestion}
                      className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#221D1A] py-2.5 text-xs font-semibold text-[#FAF6F0] transition active:scale-[0.98]"
                    >
                      <span>
                        {step === questions.length - 1 ? 'Ver resultado' : 'Próxima pergunta'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </motion.div>
                )}
              </motion.div>
            </motion.div>
          </AnimatePresence>

          <motion.div
            animate={nudgeShake ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }}
            transition={{ duration: 0.36 }}
            className={`mt-4 flex items-center justify-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
              nudgeShake ? 'text-[#D1655B]' : 'text-[#70645D]/75'
            }`}
          >
            <Lock className="h-3 w-3 text-[#D1655B]" />
            <span>Conclua o quiz para seguir</span>
          </motion.div>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-1 flex-col items-center justify-center text-center"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F3DFDC] text-[#D1655B]">
            <Trophy className="h-8 w-8" />
          </div>

          <span className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-[#70645D]">
            Resultado da Sintonia
          </span>

          <div className="mt-2 font-serif text-5xl font-medium text-[#221D1A]">
            {totalCorrect}/{totalQuestions}
          </div>
          <p className="mt-1 font-mono text-xs text-[#D1655B]">{scorePct}% de acerto</p>

          <p className="mt-4 max-w-[30ch] text-sm leading-relaxed text-[#70645D]">
            {scorePct >= 75
              ? 'Sintonia absurda! Vocês lembram até dos detalhes escondidos de 2026.'
              : 'Mais importante que acertar tudo é ter vivido cada uma dessas memórias juntos.'}
          </p>

          <div className="mt-7 flex w-full max-w-[280px] flex-col gap-2.5">
            <button
              type="button"
              onClick={onContinue}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#221D1A] py-3.5 text-sm font-semibold text-[#FAF6F0] shadow-sm transition active:scale-[0.98]"
            >
              <span>Ver próximos capítulos</span>
              <ChevronDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#221D1A]/15 bg-white/70 py-2.5 text-xs font-medium text-[#70645D]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Jogar de novo</span>
            </button>
          </div>
        </motion.div>
      )}
    </section>
  );
}
