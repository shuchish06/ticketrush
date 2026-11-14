import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

const WORDS = { bus: 'Bus', train: 'Train', all: 'Tickets' };
const FLIP_MS = 460;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function TypingHeadline({ mode = 'all' }) {
  const word = WORDS[mode] || WORDS.all;
  const [reduced] = useState(prefersReducedMotion);
  const [display, setDisplay] = useState(word);
  const [incoming, setIncoming] = useState(null);
  const [phase, setPhase] = useState('idle');
  const [slotWidth, setSlotWidth] = useState(0);
  const measureRef = useRef(null);

  useLayoutEffect(() => {
    const probe = measureRef.current;
    if (!probe) return;
    probe.textContent = incoming || display;
    const next = Math.ceil(probe.getBoundingClientRect().width);
    setSlotWidth((current) => (current === next ? current : next));
  }, [display, incoming]);

  useEffect(() => {
    if (word === display && !incoming) return undefined;
    if (reduced) {
      setDisplay(word);
      setIncoming(null);
      setPhase('idle');
      return undefined;
    }

    setIncoming(word);
    setPhase('ready');
    const frame = requestAnimationFrame(() => setPhase('run'));
    const timer = window.setTimeout(() => {
      setDisplay(word);
      setIncoming(null);
      setPhase('idle');
    }, FLIP_MS);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [word, display, incoming, reduced]);

  const shownPose = phase === 'run' && incoming ? 'out' : 'show';
  const nextPose = phase === 'run' ? 'show' : 'in';

  return (
    <h1 className="home-hero__title" aria-label={`Book Your ${word} Now!`}>
      <span aria-hidden="true">
        Book Your{' '}
        <span
          className="home-hero__flip"
          style={slotWidth ? { '--flip-width': `${slotWidth}px` } : undefined}
        >
          <span data-pose={shownPose}>{display}</span>
          {incoming && <span data-pose={nextPose}>{incoming}</span>}
        </span>
        <span ref={measureRef} className="home-hero__flip-measure" aria-hidden="true">{incoming || display}</span>
        {' '}Now!
      </span>
    </h1>
  );
}
