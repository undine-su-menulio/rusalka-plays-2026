/* Local, on-demand font embedding; no installed CJK font or network required. */
(function () {
  'use strict';
  let regularPromise = null;
  let cjkPromise = null;
  function addFont(name, data) {
    return new FontFace(name, `url(${data})`).load().then(font => {
      document.fonts.add(font);
      return font;
    });
  }
  function cjkData() {
    if (window.FEBRUARY_EXPORT_CJK) return Promise.resolve(window.FEBRUARY_EXPORT_CJK);
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'export-cjk-font.js?v=1';
      script.onload = () => {
        script.remove();
        if (window.FEBRUARY_EXPORT_CJK) resolve(window.FEBRUARY_EXPORT_CJK);
        else reject(new Error('CJK export font missing'));
      };
      script.onerror = () => { script.remove(); reject(new Error('CJK export font unavailable')); };
      document.head.append(script);
    });
  }
  async function load(regularData, content) {
    if (!regularPromise) regularPromise = addFont('FebruaryExport', regularData)
      .catch(error => { regularPromise = null; throw error; });
    await regularPromise;
    let extra = '';
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(content)) {
      if (!cjkPromise) cjkPromise = cjkData().then(async data => {
        await addFont('FebruaryExportCJK', data.font);
        return data.font;
      }).catch(error => { cjkPromise = null; throw error; });
      extra = await cjkPromise;
    }
    return {
      canvasFamily: extra ? 'FebruaryExport, FebruaryExportCJK, sans-serif' : 'FebruaryExport, sans-serif',
      radarFamily: extra ? 'Comfortaa, FebruaryExportCJK, sans-serif' : 'Comfortaa, sans-serif',
      svgStyle: `<style>@font-face{font-family:Comfortaa;src:url('${regularData}') format('truetype');font-weight:400}` +
        (extra ? `@font-face{font-family:FebruaryExportCJK;src:url('${extra}') format('opentype');font-weight:400}` : '') + '</style>'
    };
  }
  window.FebruaryExportFonts = Object.freeze({ load });
})();
