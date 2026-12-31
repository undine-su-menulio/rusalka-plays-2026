/* Explicit local-text bindings. No mutation observer or partial-word replacement. */
(() => {
  'use strict';
  const normalize = text => String(text).replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
  const cyrillic = text => /[А-Яа-яЁё]/.test(text);
  function create({month, dictionaries, priority='en', title}) {
    let language = GameLocale.initial(month);
    const missing = new Set(), bindings = new Map(), attributes = new Map();
    const sourceNodes = [], sourceAttributes = [];
    function t(source, vars={}) {
      const key=normalize(source);
      let result=language==='ru' ? source : dictionaries[language]?.[key];
      if(result===undefined) {
        if(cyrillic(source))missing.add(`${language}: ${key}`);
        result=source;
      }
      const values=typeof vars==='function' ? vars() : vars;
      return String(result).replace(/\{(\w+)\}/g,(_,key)=>values[key]??'');
    }
    function render(binding) {
      return binding.render ? binding.render() : t(binding.source,binding.vars);
    }
    function bind(element, callback) {
      const binding={render:callback};bindings.set(element,binding);element.textContent=render(binding);
    }
    function text(element, source, vars={}) {
      if(typeof element==='string')element=document.getElementById(element);
      const binding={source,vars};bindings.set(element,binding);element.textContent=render(binding);
    }
    function attr(element,name,source,vars={}) {
      if(typeof element==='string')element=document.getElementById(element);
      let map=attributes.get(element);if(!map){map=new Map();attributes.set(element,map);}
      map.set(name,{source,vars});element.setAttribute(name,t(source,vars));
    }
    if(!document.querySelector('.languages')) {
      const group=document.createElement('div');group.className='languages';group.setAttribute('role','group');
      document.querySelector('.page-header').append(group);
    }
    GameLocale.controls(priority);
    // Native modal dialogs make the page header inert. Provide equal controls
    // inside them, keeping IDs unique and all game buttons/listeners intact.
    for(const dialog of document.querySelectorAll('dialog')) {
      const group=document.querySelector('.languages').cloneNode(true);
      group.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      (dialog.firstElementChild||dialog).prepend(group);
    }
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())) {
      if(cyrillic(node.nodeValue)&&!node.parentElement.closest('script,style,.languages,[translate="no"]'))sourceNodes.push({node,source:node.nodeValue});
    }
    for(const element of document.querySelectorAll('[aria-label],[title],[alt],[placeholder],meta[name="description"]')) {
      if(element.closest('[translate="no"]'))continue;
      for(const name of ['aria-label','title','alt','placeholder','content']) {
        const source=element.getAttribute(name);
        if(source&&cyrillic(source))sourceAttributes.push({element,name,source});
      }
    }
    function apply() {
      for(const {node,source} of sourceNodes) {
        if(!node.isConnected)continue;
        node.nodeValue=source.replace(/\S[\s\S]*\S|\S/u,part=>t(part));
      }
      for(const {element,name,source} of sourceAttributes)if(element.isConnected)element.setAttribute(name,t(source));
      for(const [element,binding] of bindings) {
        if(element.isConnected)element.textContent=render(binding);else bindings.delete(element);
      }
      for(const [element,map] of attributes) {
        if(!element.isConnected){attributes.delete(element);continue;}
        for(const [name,binding] of map)element.setAttribute(name,render(binding));
      }
      document.title=t(title);GameLocale.apply(month,language);
    }
    function setLanguage(code) {
      if(!GameLocale.codes.includes(code))return;
      language=code;apply();window.dispatchEvent(new Event(`${month}-language-change`));
    }
    document.addEventListener('click',event=>{
      const button=event.target.closest('.languages button[data-language]');
      if(button)setLanguage(button.dataset.language);
    });
    apply();
    return Object.freeze({t,text,attr,bind,apply,setLanguage,get lang(){return language;},get missing(){return [...missing];}});
  }
  window.GameText=Object.freeze({create,normalize});
})();
