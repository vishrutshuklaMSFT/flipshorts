const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function recordCadence(start) {
  const events = [];
  let capped = false;
  return {
    observe(draft, now) {
      const heading = draft.heading.length;
      const copy = draft.copy.length;
      const last = events.at(-1);
      if (capped || (last?.[1] === heading && last?.[2] === copy)) return;
      if (events.length >= 128 || now - start > 20000) {
        capped = true;
        return;
      }
      events.push([Math.round(now - start), heading, copy]);
    },
    finish(draft, card, now) {
      const duration = Math.round(now - start);
      if (capped || !events.length || duration < 32 || duration > 20000 ||
        !card.heading.startsWith(draft.heading) || !card.copy.startsWith(draft.copy)) return;
      return { events, duration };
    }
  };
}

export function playCadence(card, { events, duration }, draw, finish) {
  const start = performance.now();
  let index = 0, frame;
  function tick(now) {
    const elapsed = now - start;
    let update;
    while (index < events.length && events[index][0] <= elapsed) update = events[index++];
    if (update) draw([card.heading.slice(0, update[1]), card.copy.slice(0, update[2])]);
    if (elapsed >= duration) finish();
    else frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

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
