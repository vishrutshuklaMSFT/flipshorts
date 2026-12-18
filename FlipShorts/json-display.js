export function formatJsonSource(text) {
  try { JSON.parse(text); }
  catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
  // Change only whitespace between tokens: keep escapes, duplicate keys and exact number literals.
  const tokens = text.match(/"(?:[^"\\]|\\[\s\S])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g);
  let depth = 0;
  const indent = () => '\n' + '  '.repeat(Math.min(depth, 20));
  return tokens.map((token, index) => {
    const previous = tokens[index - 1];
    if (token === '}' || token === ']') {
      depth--;
      return previous === '{' || previous === '[' ? token : indent() + token;
    }
    const prefix = previous === '{' || previous === '[' || previous === ',' ? indent() : previous === ':' ? ' ' : '';
    if (token === '{' || token === '[') depth++;
    return prefix + token;
  }).join('');
}

export const formattedJsonNote = 'Formatted for readability. Only whitespace outside strings is changed.';
export const rawJsonNote = 'Exact captured text, including its original whitespace and escapes.';
