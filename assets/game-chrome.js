/* Move existing nodes only: preserve translation bindings and audio listeners. */
document.addEventListener('DOMContentLoaded', () => {
  const header = document.querySelector('.page-header');
  if (!header) return;
  const chapter = header.querySelector('.chapter');
  const tools = document.createElement('div');
  tools.className = 'game-header-tools';
  const controls = [...header.querySelectorAll('.music-controls, #sound'), ...header.querySelectorAll('.languages')];
  for (const element of controls) {
    tools.append(element);
  }
  if (chapter) header.append(chapter);
  for (const wrapper of header.querySelectorAll('.header-right')) {
    if (!wrapper.children.length) wrapper.remove();
  }
  header.append(tools);
  // Header typography only. Keep the existing text nodes so each month's
  // translation bindings still own them; do not touch game text or listeners.
  const brand = header.querySelector('.brand');
  if (brand) {
    const keepMoonTogether = () => {
      const walker = document.createTreeWalker(brand, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const text = node.nodeValue
          .replace(/from[ \u00a0]+the[ \u00a0]+Moon/g, 'from\u00a0the\u00a0Moon')
          .replace(/του[ \u00a0]+Φεγγαριού/g, 'του\u00a0Φεγγαριού');
        if (text !== node.nodeValue) node.nodeValue = text;
      }
    };
    // Localizers use both textContent and individual text-node bindings.
    // Observe this one link, not the page, to cover initial and live languages.
    const observer = new MutationObserver(keepMoonTogether);
    observer.observe(brand, {subtree:true, childList:true, characterData:true});
    keepMoonTogether();
  }
});
