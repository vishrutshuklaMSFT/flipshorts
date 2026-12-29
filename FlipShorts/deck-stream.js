import { answerLimit, cardProblem, deckLanguageProblem, draftLimits, invalidCardText, localDeckProblem, maxCards, nestingLimit, parseBeforeCovered, repairCites, schemaProblem } from './contract.js';

const space = /[ \t\r\n]/;
const number = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
const escapes = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
const isCard = (path) => path.length >= 2 && path[0] === 'cards' && Number.isInteger(path[1]) && path[1] < maxCards;

// Tokenize each character once. Track container paths separately from string/escape state;
// only direct heading/copy string values in the root cards array can produce drafts.
export class DeckStream {
  #text = '';
  #offset = 0;
  #stack = [];
  #token;
  #root = false;
  #problem;
  #pending;
  #truncated = false;
  #formed = 0;
  #languageTag;
  #cardProblem;
  #cardsEnd;
  #settled = false;
  #article;
  #repaired = 0;

  constructor(emit, validateCard = cardProblem, article = '') {
    this.emit = emit;
    this.#cardProblem = validateCard;
    this.#article = article;
  }

  #fail(problem = 'JSON syntax') {
    this.#problem = problem;
    this.#pending = undefined;
  }

  #flush() {
    if (this.#pending) this.emit(this.#pending);
    this.#pending = undefined;
  }

  #stringChar(token, ch) {
    if (token.hex !== undefined) {
      if (!/^[\da-f]$/i.test(ch)) return this.#fail();
      token.hex += ch;
      if (token.hex.length === 4) {
        this.#append(token, String.fromCharCode(parseInt(token.hex, 16)));
        token.hex = undefined;
      }
    } else if (token.escape) {
      token.escape = false;
      if (ch === 'u') token.hex = '';
      else if (Object.hasOwn(escapes, ch)) this.#append(token, escapes[ch]);
      else this.#fail();
    } else if (ch === '\\') {
      token.escape = true;
    } else if (ch === '"') {
      if (token.key) {
        const context = this.#stack.at(-1);
        if (context.keys.has(token.value)) return this.#fail('duplicate JSON field');
        context.keys.add(token.value);
        context.key = token.value;
        // Everything the deck needs comes before followUp.
        if (this.#stack.length === 1 && token.value === 'followUp' && this.#cardsEnd !== undefined) this.#settled = true;
        context.state = 'colon';
      } else if (token.languageTag) {
        this.#languageTag = token.value;
      }
      this.#token = undefined;
    } else if (ch.charCodeAt(0) < 32) {
      this.#fail();
    } else {
      this.#append(token, ch);
    }
  }

  #append(token, text) {
    token.value += text;
    if (!token.field) return;
    if (token.value.length > draftLimits[token.field] || invalidCardText.test(text)) {
      return this.#fail(`cards[${token.index}].${token.field}`);
    }
    const endless = /[\ud800-\udbff]$/.test(token.value);
    const safe = endless ? token.value.slice(0, -1) : token.value;
    if (!safe.isWellFormed()) return this.#fail(`cards[${token.index}].${token.field}`);
    if (safe && !endless) this.#pending = { type: 'draft', index: token.index, field: token.field, text: safe };
  }

  #value(ch, context) {
    const path = context ? [...context.path, context.type === 'array' ? context.index++ : context.key] : [];
    if (context) context.state = 'after';
    else this.#root = true;
    const languageTag = path.length === 1 && path[0] === 'languageTag';
    if (languageTag) this.#languageTag = null;
    if (ch === '{' || ch === '[') {
      if (this.#stack.length >= nestingLimit) return this.#fail('JSON nesting limit');
      this.#stack.push({ type: ch === '{' ? 'object' : 'array', path, state: 'first', start: this.#offset, keys: new Set(), index: 0 });
    } else if (ch === '"') {
      const field = isCard(path) && path.length === 3 && Object.hasOwn(draftLimits, path[2]) ? path[2] : null;
      this.#token = { value: '', field, index: path[1], languageTag };
    } else if (/[-\dntf]/.test(ch)) {
      this.#token = { primitive: ch };
    } else this.#fail();
  }

  #close(context) {
    this.#stack.pop();
    const { path } = context;
    if (path.length === 1 && path[0] === 'cards') this.#cardsEnd = this.#offset + 1;
    if (path.length !== 2 || !isCard(path)) return;
    const raw = this.#text.slice(context.start, this.#offset + 1);
    let card;
    try {
      card = JSON.parse(raw);
    } catch (error) {
      if (error instanceof SyntaxError) return this.#fail();
      throw error;
    }
    const checked = repairCites(card, this.#article);
    card = checked.card;
    this.#repaired += checked.repaired;
    const problem = this.#cardProblem(card, `$.cards[${path[1]}]`);
    if (problem) return this.#fail(problem);
    this.#flush();
    this.#formed++;
    this.emit({ type: 'card', index: path[1], card, raw });
  }

  push(text) {
    const room = answerLimit - this.#text.length;
    this.#text += text.slice(0, room);
    this.#read();
    // Read what fits first, so that the first problem is the same however the answer was split.
    if (text.length > room) {
      this.#truncated = true;
      if (!this.#problem) this.#fail('answer length');
    }
  }

  #read() {
    if (this.#problem) return;
    for (; this.#offset < this.#text.length && !this.#problem; this.#offset++) {
      const ch = this.#text[this.#offset];
      const token = this.#token;
      if (token && token.primitive === undefined) {
        this.#stringChar(token, ch);
        continue;
      }
      if (token) {
        if (!/[\s,\]}]/.test(ch)) {
          token.primitive += ch;
          continue;
        }
        if (!number.test(token.primitive) && !['true', 'false', 'null'].includes(token.primitive)) {
          this.#fail();
          break;
        }
        this.#token = undefined;
      }
      if (space.test(ch)) continue;
      const context = this.#stack.at(-1);
      if (!context) {
        if (this.#root || ch !== '{') this.#fail();
        else this.#value(ch);
        continue;
      }
      const object = context.type === 'object';
      const close = object ? '}' : ']';
      if (context.state === 'after' || context.state === 'first') {
        if (ch === close) {
          this.#close(context);
          continue;
        }
        if (context.state === 'after') {
          if (ch === ',') context.state = 'next';
          else this.#fail();
          continue;
        }
      }
      if (!object || context.state === 'value') this.#value(ch, context);
      else if (context.state === 'colon') {
        if (ch === ':') context.state = 'value';
        else this.#fail();
      } else if (ch === '"') {
        this.#flush();
        this.#token = { key: true, value: '' };
      } else this.#fail();
    }
    this.#flush();
  }

  get capture() {
    return { text: this.#text, truncated: this.#truncated };
  }

  // True once all cards have arrived and only the suggested searches remain.
  get settled() {
    return this.#settled;
  }

  canKeepPreview(language) {
    if (!this.#formed) return false;
    if (!this.#truncated) {
      try {
        const value = JSON.parse(this.#text);
        return typeof value === 'object' && value !== null && !deckLanguageProblem(value.languageTag, language);
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
    }
    return this.#languageTag !== null && (this.#languageTag === undefined || !deckLanguageProblem(this.#languageTag, language));
  }

  finish(language, checks = {}) {
    const streamProblem = this.#settled ? null : this.#problem ?? (!this.#root || this.#stack.length || this.#token ? 'incomplete JSON' : null);
    checks.incremental = streamProblem ? `Failed — ${streamProblem}; ${this.#formed} cards validated before it.`
      : `Passed — ${this.#formed} cards validated during streaming.`;
    if (this.#truncated && !this.#settled) {
      checks.parse = 'Skipped — answer exceeded the capture and parse limit.';
      return { problem: streamProblem ?? 'answer length' };
    }
    let deck, followUp;
    try {
      deck = JSON.parse(this.#settled ? `${this.#text.slice(0, this.#cardsEnd)}}` : this.#text);
      if (this.#settled) {
        // A broken followUp leaves the cards as they are, and a broken list at its end leaves the theme and questions.
        try { ({ followUp } = JSON.parse(this.#text)); } catch { followUp = parseBeforeCovered(this.#text, 2)?.followUp; }
      } else if (deck && typeof deck === 'object') {
        // It is checked apart from the cards, also when a card already failed.
        ({ followUp } = deck);
        delete deck.followUp;
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      checks.parse = 'Failed — invalid or incomplete JSON.';
      return { problem: streamProblem ?? 'JSON syntax' };
    }
    checks.parse = 'Passed';
    if (Array.isArray(deck?.cards)) deck.cards = deck.cards.map((card) => repairCites(card, this.#article).card);
    const schemaError = schemaProblem(deck);
    checks.schema = schemaError ? `Failed — ${schemaError}` : 'Passed';
    if (schemaError) return { problem: streamProblem ?? schemaError };
    const localError = localDeckProblem(deck, language);
    checks.local = localError ? `Failed — ${localError}` : this.#repaired
      ? `Passed — ${this.#repaired} ${this.#repaired === 1 ? 'quote was' : 'quotes were'} shortened or dropped. This only affects highlighting.` : 'Passed';
    const problem = streamProblem ?? localError;
    return problem ? { problem } : { deck, ...(followUp === undefined ? {} : { followUp }) };
  }
}
