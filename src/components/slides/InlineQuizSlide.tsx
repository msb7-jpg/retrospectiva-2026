import { motion } from 'framer-motion';
import { Check, ChevronDown, Lock, Maximize2, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { playCorrectSfx, playWrongSfx } from '../../lib/sfx';
import type { QuizQuestion } from '../../types/content';
import { ConfettiBurst } from '../ConfettiBurst';
import { OptimizedPhoto } from '../OptimizedPhoto';
import type { LightboxPhoto } from '../PhotoLightbox';

interface InlineQuizSlideProps {
  question: QuizQuestion;
  selectedOption: number | null;
  onSelectOption: (optionIndex: number) => void;
  onNext: () => void;
  onOpenPhoto?: (photo: LightboxPhoto) => void;
  nudgeKey?: number;
}

export function InlineQuizSlide({
  question,
  selectedOption,
  onSelectOption,
  onNext,
  onOpenPhoto,
  nudgeKey = 0,
}: InlineQuizSlideProps) {
  const answered = selectedOption !== null;
  const isCorrect = selectedOption === question.correctIndex;
  const showGrayscale = Boolean(question.grayscaleBeforeAnswer && !answered);

  const [confettiKey, setConfettiKey] = useState(0);
  const [wrongShakeKey, setWrongShakeKey] = useState(0);
  const [showWrongFlash, setShowWrongFlash] = useState(false);
  const [nudgeShake, setNudgeShake] = useState(false);

  useEffect(() => {
    if (nudgeKey <= 0 || answered) return;
    setNudgeShake(true);
    const t = window.setTimeout(() => setNudgeShake(false), 450);
    return () => window.clearTimeout(t);
  }, [nudgeKey, answered]);

  const handleSelect = (idx: number) => {
    if (answered) return;
    onSelectOption(idx);
    if (idx === question.correctIndex) {
      playCorrectSfx();
      setConfettiKey((k) => k + 1);
    } else {
      playWrongSfx();
      setWrongShakeKey((k) => k + 1);
      setShowWrongFlash(true);
      window.setTimeout(() => setShowWrongFlash(false), 450);
    }
  };

  const canOpenLightbox = Boolean(question.photo && (!question.grayscaleBeforeAnswer || answered));

  const openPhoto = () => {
    if (!question.photo || !canOpenLightbox) return;
    onOpenPhoto?.({
      filename: question.photo,
      title: question.question,
      subtitle: 'Primeira Memória',
    });
  };

  return (
    <section className="story-slide paper-grain-dark relative flex flex-col justify-between bg-[#171412] px-5 pt-16 pb-20 text-[#FAF6F0]">
      <ConfettiBurst burstKey={confettiKey} />

      {/* Brief red edge flash on wrong answer */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-30 border-4 border-[#D1655B]/70 bg-[#D1655B]/20 transition-opacity duration-450 ${
          showWrongFlash ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <motion.div
        key={wrongShakeKey}
        animate={wrongShakeKey > 0 ? { x: [0, -10, 10, -7, 7, -3, 3, 0] } : { x: 0 }}
        transition={{ duration: 0.42 }}
        className="flex flex-1 flex-col justify-center"
      >
        <div
          className={`flex items-center justify-between transition-all duration-500 ${
            !answered ? 'opacity-45 grayscale-[50%]' : 'opacity-100'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#E68378]">
            <Sparkles className="h-3 w-3" />
            Desafio relâmpago
          </span>
          {answered && (
            <span className="font-mono text-[11px] text-[#C79A5B]">
              {isCorrect ? 'Acertou!' : 'Memória desbloqueada'}
            </span>
          )}
        </div>

        {question.photo && (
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
            className={`relative mt-3 aspect-[4/3] w-full overflow-hidden rounded-[22px] border border-white/10 bg-[#221E1B] ${
              canOpenLightbox ? 'cursor-zoom-in' : ''
            }`}
          >
            <OptimizedPhoto
              filename={question.photo}
              alt="Foto do desafio"
              className="h-full w-full"
              focalPoint={question.focalPoint ?? 'top'}
              grayscale={showGrayscale}
              priority
            />
            {showGrayscale && (
              <div className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full bg-black/65 px-2.5 py-1 font-mono text-[10px] text-white/85 backdrop-blur-xs">
                Responda para revelar as cores
              </div>
            )}
            {canOpenLightbox && (
              <div className="pointer-events-none absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white/90 backdrop-blur-md">
                <Maximize2 className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        )}

        <h2 className="mt-3.5 font-serif text-[1.25rem] font-medium leading-snug">
          {question.question}
        </h2>

        <motion.div
          animate={nudgeShake ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }}
          transition={{ duration: 0.36 }}
          className={`mt-3 grid grid-cols-2 gap-2 rounded-2xl transition-all ${
            !answered ? 'ring-1 ring-[#E68378]/35 p-1 -m-1' : ''
          }`}
        >
          {question.options.map((option, idx) => {
            const isPicked = selectedOption === idx;
            const isRightOption = idx === question.correctIndex;

            let btnStyle =
              'border-white/14 bg-white/8 text-[#FAF6F0] hover:bg-white/14';
            if (answered) {
              if (isRightOption) {
                btnStyle = 'border-[#6BCB8B]/60 bg-[#6BCB8B]/20 text-white';
              } else if (isPicked) {
                btnStyle = 'border-[#E68378]/60 bg-[#E68378]/20 text-white/85';
              } else {
                btnStyle = 'border-white/8 bg-white/4 text-white/45';
              }
            }

            return (
              <button
                key={option}
                type="button"
                disabled={answered}
                onClick={() => handleSelect(idx)}
                className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left text-sm font-medium transition active:scale-[0.98] ${btnStyle}`}
              >
                <span>{option}</span>
                {answered && isRightOption && <Check className="h-4 w-4 text-[#6BCB8B]" />}
                {answered && isPicked && !isRightOption && (
                  <X className="h-4 w-4 text-[#E68378]" />
                )}
              </button>
            );
          })}
        </motion.div>

        {!answered && (
          <div
            className={`mt-3 flex items-center justify-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
              nudgeShake ? 'text-[#E68378]' : 'text-white/55'
            }`}
          >
            <Lock className="h-3 w-3 text-[#E68378]" />
            <span>Responda para desbloquear o próximo slide</span>
          </div>
        )}

        {answered && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#221E1B] px-3.5 py-2.5"
          >
            <p className="text-xs leading-relaxed text-white/85">
              {isCorrect ? question.correctReaction : question.wrongReaction}
            </p>
            <button
              type="button"
              onClick={onNext}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FAF6F0] px-3 py-1.5 text-xs font-semibold text-[#171412]"
            >
              <span>Seguir</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </motion.div>
    </section>
  );
}
