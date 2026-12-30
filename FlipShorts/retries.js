// Pages and searches of one Catch me up run that failed for a passing reason, and are asked for again in the background: twice at most, each time
// with a longer time limit. The run never waits for them. It takes what has arrived at a safe point, where no call to Gemini is on its way.
// Everything here lives in memory only, and belongs to one run: once it is stopped, a late answer goes nowhere.
const most = 2;
const between = 2000;
const atOnce = 5;

const pause = (ms, signal) => new Promise((resolve) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
});

export function createRetries({ sleep = pause, startedAt = Date.now() } = {}) {
  const controller = new AbortController(), { signal } = controller;
  const jobs = [], waiting = new Set(), kept = [];
  let running = 0, held = false, sink;
  const changed = () => { for (const go of [...waiting]) go(); };
  // Resolves the next time a try ends, or something here changes.
  const next = () => new Promise((resolve) => {
    const go = () => { waiting.delete(go); resolve(); };
    waiting.add(go);
  });
  const emit = (event) => { if (sink) sink(event); else kept.push(event); };
  const open = (kind) => jobs.filter((job) => job.state === 'open' && (!kind || job.kind === kind));
  const arrived = (kind) => jobs.filter((job) => job.state === 'arrived' && (!kind || job.kind === kind));

  async function work(job) {
    while (job.state === 'open') {
      while (!signal.aborted && (held || running >= atOnce)) await next();
      if (signal.aborted) return;
      job.tries++;
      running++;
      const outcome = await job.attempt(job.tries, signal).catch(() => ({}));
      running--;
      if (signal.aborted) return;
      if (outcome.answer) Object.assign(job, { state: 'arrived', answer: outcome.answer });
      else if (!outcome.passing || job.tries >= most) job.state = 'gone';
      // A rejected key or a used up allowance ends every other try as well.
      if (outcome.stop) for (const other of open()) other.state = 'gone';
      changed();
      if (job.state === 'open') await sleep(between, signal);
    }
  }

  return {
    // `attempt(n, signal)` makes the request once more. It returns the answer, or whether the failure is a passing one.
    add(kind, id, attempt) {
      if (signal.aborted || jobs.some((job) => job.kind === kind && job.id === id)) return;
      const job = { kind, id, attempt, tries: 0, state: 'open' };
      jobs.push(job);
      void work(job);
    },
    open: (kind) => open(kind).length,
    arrived: (kind) => arrived(kind).length,
    // Whether another try for this one is still on its way.
    tries: (kind, id) => open(kind).some((job) => job.id === id),
    // Hands over what has arrived, once.
    take: (kind) => arrived(kind).map((job) => {
      job.state = 'taken';
      return { id: job.id, tries: job.tries, answer: job.answer };
    }),
    // How many were tried again, and how many of them came through.
    counts: () => Object.fromEntries([['pages', 'page'], ['searches', 'search']].map(([name, kind]) => [name, jobs.filter((job) => job.kind === kind)])
      .filter(([, list]) => list.length).map(([name, list]) => [name, { of: list.length, loaded: list.filter(({ state }) => state === 'arrived' || state === 'taken').length, tries: list.reduce((sum, { tries }) => sum + tries, 0) }])),
    next: () => signal.aborted || !open().length ? Promise.resolve() : next(),
    // Nothing new is asked for until release(). What is on its way may still arrive.
    hold() { held = true; },
    release() {
      held = false;
      changed();
    },
    stop() {
      for (const job of open()) job.state = 'gone';
      controller.abort();
      changed();
    },
    get stopped() { return signal.aborted; },
    // Events go to the reader while one is connected. During the countdown nobody listens, so they are kept until then.
    connect(target) {
      sink = target;
      if (sink) for (const event of kept.splice(0)) sink(event);
    },
    trace: (kind, actor, title, data, { stage } = {}) => emit({ type: 'trace', ms: Math.max(0, Date.now() - startedAt), kind, actor, title, group: 'Later tries', label: `${actor} · ${title}`, stage, data })
  };
}
