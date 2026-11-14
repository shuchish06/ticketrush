import React, { useEffect, useState } from 'react';

const WORDS = ['Bus', 'Train'];
const TYPE_MS = 110;
const DELETE_MS = 70;
const HOLD_MS = 1400;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function TypingHeadline({ mode = 'all' }) {
  const pinned = mode === 'bus' ? 'Bus' : mode === 'train' ? 'Train' : '';
  const [reduced] = useState(prefersReducedMotion);
  const [text, setText] = useState(pinned || WORDS[0]);

  useEffect(() => {
    if (pinned) {
      setText(pinned);
      return undefined;
    }
    if (reduced) return undefined;

    let cancelled = false;
    let timer = 0;
    let wordIndex = 0;
    let length = WORDS[0].length;
    let phase = 'hold';

    const schedule = (delay) => {
      timer = window.setTimeout(step, delay);
    };

    const step = () => {
      if (cancelled) return;
      const word = WORDS[wordIndex];

      if (phase === 'hold') {
        phase = 'delete';
        schedule(DELETE_MS);
        return;
      }

      if (phase === 'delete') {
        length -= 1;
        setText(word.slice(0, length));
        if (length === 0) {
          wordIndex = (wordIndex + 1) % WORDS.length;
          phase = 'type';
          schedule(TYPE_MS);
          return;
        }
        schedule(DELETE_MS);
        return;
      }

      length += 1;
      const next = WORDS[wordIndex];
      setText(next.slice(0, length));
      if (length === next.length) {
        phase = 'hold';
        schedule(HOLD_MS);
        return;
      }
      schedule(TYPE_MS);
    };

    schedule(HOLD_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [reduced, pinned]);

  return (
    <h1 className="home-hero__title" aria-label={pinned ? `Book Your ${pinned} Now!` : 'Book Your Bus or Train Now!'}>
      <span aria-hidden="true">Book Your {text} Now!</span>
    </h1>
  );
}
