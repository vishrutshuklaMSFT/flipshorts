import { cardProblem, deckProblem, draftLimits, invalidCardText } from './contract.js';

const maxAnswer = 24000;
const space = /[ \t\r\n]/;
const number = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
const escapes = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
const isCard = (path) => path.length >= 2 && path[0] === 'cards' && Number.isInteger(path[1]) && path[1] < 10;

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

  constructor(emit) { this.emit = emit; }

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
        context.state = 'colon';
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
    if (ch === '{' || ch === '[') {
      if (this.#stack.length >= 16) return this.#fail('JSON nesting');
      this.#stack.push({ type: ch === '{' ? 'object' : 'array', path, state: 'first', start: this.#offset, keys: new Set(), index: 0 });
    } else if (ch === '"') {
      const field = isCard(path) && path.length === 3 && Object.hasOwn(draftLimits, path[2]) ? path[2] : null;
      this.#token = { value: '', field, index: path[1] };
    } else if (/[-\dntf]/.test(ch)) {
      this.#token = { primitive: ch };
    } else this.#fail();
  }

  #close(context) {
    this.#stack.pop();
    const { path } = context;
    if (path.length !== 2 || !isCard(path)) return;
    let card;
    try {
      card = JSON.parse(this.#text.slice(context.start, this.#offset + 1));
    } catch (error) {
      if (error instanceof SyntaxError) return this.#fail();
      throw error;
    }
    const problem = cardProblem(card);
    if (problem) return this.#fail(`cards[${path[1]}].${problem}`);
    this.#flush();
    this.emit({ type: 'card', index: path[1], card });
  }

  push(text) {
    if (this.#problem) return;
    if (this.#text.length + text.length > maxAnswer) return this.#fail('answer length');
    this.#text += text;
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

  finish(language) {
    if (this.#problem) return { problem: this.#problem };
    if (!this.#root || this.#stack.length || this.#token) return { problem: 'incomplete JSON' };
    try {
      const deck = JSON.parse(this.#text);
      const problem = deckProblem(deck, language);
      return problem ? { problem } : { deck };
    } catch (error) {
      if (error instanceof SyntaxError) return { problem: 'JSON syntax' };
      throw error;
    }
  }
}
