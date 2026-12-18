const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function playText(parts, speed, draw, finish) {
  const frames = parts.map((part) => [...segmenter.segment(part)].map(({ index, segment }) => index + segment.length));
  const total = frames.reduce((sum, part) => sum + part.length, 0);
  const duration = Math.max(850, Math.min(16000, total / speed * 1000));
  const start = performance.now();
  let frame;
  let previous = -1;
  function tick(now) {
    const progress = Math.max(0, Math.min(1, (now - start) / duration));
    let remaining = Math.floor(progress * total);
    if (remaining !== previous) {
      previous = remaining;
      draw(parts.map((text, index) => {
        const ends = frames[index];
        const visible = Math.min(remaining, ends.length);
        remaining -= visible;
        return visible ? text.slice(0, ends[visible - 1]) : '';
      }));
    }
    if (progress < 1) frame = requestAnimationFrame(tick);
    else finish();
  }
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
