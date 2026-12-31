/* Display typography only: editorial sources and quoted words stay unchanged. */
(function () {
  'use strict';
  const shortWords = /(?<![\p{L}\p{N}_])(?:а|и|но|да|ни|или|либо|что|чтоб|как|в|во|к|ко|с|со|у|о|об|обо|от|до|из|изо|за|по|на|над|под|при|про|без|для|не|бы|же|ли)[ \t]+(?=[«„“"(]*[\p{L}\p{N}])/giu;

  function format(text) {
    return String(text)
      .replace(shortWords, match => match.replace(/[ \t]+$/u, '\u00a0'))
      .replace(/[ \t]+(?=—)/gu, '\u00a0');
  }

  function set(element, text) { element.textContent = format(text); }

  function formatTree(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement?.closest('script,style,noscript,code,pre') ?
          NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) walker.currentNode.nodeValue = format(walker.currentNode.nodeValue);
  }

  window.FebruaryText = Object.freeze({ format, set, formatTree });
})();
