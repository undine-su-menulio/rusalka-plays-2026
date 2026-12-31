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
});
