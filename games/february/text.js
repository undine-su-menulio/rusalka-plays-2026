/* Display typography only: editorial sources and quoted words stay unchanged. */
(function () {
  'use strict';
  const shortWords = /(?<![\p{L}\p{N}_])(?:а|и|но|да|ни|или|либо|что|чтоб|как|в|во|к|ко|с|со|у|о|об|обо|от|до|из|изо|за|по|на|над|под|при|про|без|для|не|бы|же|ли)[ \t]+(?=[«„“"(]*[\p{L}\p{N}])/giu;

  function format(text) {
    return String(text)
      .replace(shortWords, match => match.replace(/[ \t]+$/u, '\u00a0'))
      .replace(/[ \t]+(?=—)/gu, '\u00a0');
  }

  function set(element, text) { element.textContent = format(window.FebruaryI18n ? window.FebruaryI18n.t(text) : text); }

  // Preserve the existing space-based Russian layout. CJK needs additional
  // boundaries, but never inserted spaces, split graphemes or orphan punctuation.
  function segments(text) {
    const value = format(text);
    const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
    if (!cjk.test(value)) return { units: value.split(' '), separator: ' ' };
    const chars = typeof Intl.Segmenter === 'function' ?
      [...new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(value)].map(item => item.segment) :
      Array.from(value.matchAll(/\P{M}\p{M}*|\p{M}+/gu), item => item[0]);
    const opening = /[（［｛〈《「『【〔“‘(\[]$/u;
    const closing = /^[，。、；：？！）》」』】〕”’…,.!?;:)\]]/u;
    const units = [];
    let unit = '';
    for (const char of chars) {
      const previous = unit.slice(-1);
      const boundary = unit && (cjk.test(previous) || cjk.test(char) || previous === ' ' || closing.test(previous));
      if (boundary && !opening.test(previous) && !closing.test(char) && char !== ' ' &&
          previous !== '\u00a0' && char !== '\u00a0' && !/^\p{M}/u.test(char)) {
        units.push(unit); unit = '';
      }
      unit += char;
    }
    if (unit) units.push(unit);
    return { units, separator: '' };
  }

  function wrap(text, measure, width) {
    const { units, separator } = segments(text);
    const lines = [];
    let line = '';
    for (const unit of units) {
      const candidate = line ? line + separator + unit : unit;
      if (line && measure(candidate) > width) { lines.push(line); line = unit; }
      else line = candidate;
    }
    if (line) lines.push(line);
    return lines;
  }

  function formatTree(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement?.closest('script,style,noscript,code,pre') ?
          NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) walker.currentNode.nodeValue = format(walker.currentNode.nodeValue);
  }

  window.FebruaryText = Object.freeze({ format, set, formatTree, segments, wrap });
})();
