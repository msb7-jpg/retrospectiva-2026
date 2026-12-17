import { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, Lock } from 'lucide-react';

interface PasscodeGateProps {
  coupleNames: string;
  question: string;
  hint: string;
  expectedCode: string;
  onUnlock: () => void;
}

export function PasscodeGate({
  coupleNames,
  question,
  hint,
  expectedCode,
  onUnlock,
}: PasscodeGateProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (digit: string) => {
    if (value.length >= expectedCode.length) return;
    const next = value + digit;
    setValue(next);
    setError(false);

    if (next.length === expectedCode.length) {
      if (next === expectedCode) {
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => {
          setValue('');
          setError(false);
        }, 550);
      }
    }
  };

  const handleBackspace = () => {
    setValue((prev) => prev.slice(0, -1));
    setError(false);
  };

  return (
    <div className="paper-grain flex h-full w-full flex-col items-center justify-center bg-[#FAF6F0] px-7 text-center text-[#221D1A]">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F3DFDC] text-[#D1655B]">
        <Lock className="h-5 w-5" />
      </div>

      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#70645D]">
        {coupleNames}
      </p>
      <h1 className="mt-2 font-serif text-2xl font-medium leading-snug">{question}</h1>
      <p className="mt-1 text-xs text-[#70645D]">Dica: {hint}</p>

      <motion.div
        animate={error ? { x: [-8, 8, -6, 6, 0] } : { x: 0 }}
        transition={{ duration: 0.35 }}
        className="my-7 flex items-center gap-3"
      >
        {Array.from({ length: expectedCode.length }).map((_, idx) => {
          const filled = idx < value.length;
          return (
            <div
              key={idx}
              className={`flex h-11 w-10 items-center justify-center rounded-xl border font-mono text-lg transition-all ${
                error
                  ? 'border-[#D1655B] bg-[#F3DFDC] text-[#D1655B]'
                  : filled
                    ? 'border-[#221D1A] bg-[#221D1A] text-[#FAF6F0]'
                    : 'border-[#221D1A]/15 bg-white/70 text-transparent'
              }`}
            >
              {filled ? value[idx] : '•'}
            </div>
          );
        })}
      </motion.div>

      <div className="grid w-full max-w-[250px] grid-cols-3 gap-2.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <button
            key={digit}
            type="button"
            onClick={() => handleDigit(digit)}
            className="h-13 rounded-2xl border border-[#221D1A]/10 bg-white/80 font-mono text-lg font-medium transition active:scale-95 active:bg-[#F2EAE0]"
          >
            {digit}
          </button>
        ))}
        <div className="flex items-center justify-center text-[#D1655B]/60">
          <Heart className="h-4 w-4" />
        </div>
        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="h-13 rounded-2xl border border-[#221D1A]/10 bg-white/80 font-mono text-lg font-medium transition active:scale-95 active:bg-[#F2EAE0]"
        >
          0
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          className="h-13 rounded-2xl border border-[#221D1A]/10 bg-[#F2EAE0]/70 text-xs font-medium text-[#70645D] transition active:scale-95"
        >
          Apagar
        </button>
      </div>
    </div>
  );
}
