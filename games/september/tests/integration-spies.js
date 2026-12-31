/* After the original engine/data, before i18n and game. No production hooks. */
(() => {
  'use strict';
  const stats = SeptemberStats;
  function freeze(value) {
    if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
  }
  for (const value of [SeptemberCases, SeptemberCatalog, SeptemberCaseTranslations, SeptemberCatalogTranslations, SeptemberInterfaceRows]) freeze(value);
  for (const [name, callback] of Object.entries(SeptemberEngine)) {
    if (typeof callback !== 'function') continue;
    SeptemberEngine[name] = (...args) => {
      stats.engine[name] = (stats.engine[name] || 0) + 1;
      if (args[0]?.ids && !Object.isFrozen(args[0])) stats.rounds.add(args[0]);
      const value = callback(...args);
      if (name === 'createRound') stats.rounds.add(value);
      return value;
    };
  }
})();
