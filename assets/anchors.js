(() => {
  'use strict';
  if (window.__mathEnhanceAnchors) return;
  window.__mathEnhanceAnchors = true;

  async function copyTex(source) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(source);
        return;
      }
    } catch { /* Try selection-based copying when clipboard access is denied. */ }
    const active = document.activeElement;
    const selection = window.getSelection();
    const ranges = selection ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange()) : [];
    const input = document.createElement('textarea');
    input.value = source;
    input.readOnly = true;
    input.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.append(input);
    try {
      input.focus({ preventScroll: true });
      input.select();
      if (!document.execCommand('copy')) throw new Error('Copy failed');
    } finally {
      input.remove();
      active?.focus({ preventScroll: true });
      if (selection) {
        selection.removeAllRanges();
        ranges.forEach(range => selection.addRange(range));
      }
    }
  }

  const copyPointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  function addCopyButtons() {
    document.querySelectorAll('.math-enhance .math-block[data-tex]').forEach(block => {
      if (!copyPointer.matches) {
        block.querySelector('.math-copy')?.remove();
        block.classList.remove('math-copy-ready', 'math-copy-visible');
        block.onpointerenter = null;
        block.onpointerleave = null;
        return;
      }
      if (block.closest('.math-enhance').dataset.copyLatex === 'false') return;
      if (block.querySelector('.math-copy')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'math-copy';
      button.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path/></svg><span class="math-copy-status" aria-live="polite"></span>';
      const states = {
        idle: ['复制 LaTeX 源码', 'M9 9h11v12H9z M15 9V3H3v12h6'],
        copied: ['已复制', 'M5 12l4 4L19 6'],
        failed: ['复制失败，请重试', 'M6 6l12 12M18 6L6 18']
      };
      function setState(state) {
        const [label, path] = states[state];
        button.dataset.state = state;
        button.setAttribute('aria-label', label);
        button.title = label;
        button.querySelector('path').setAttribute('d', path);
        button.querySelector('.math-copy-status').textContent = state === 'idle' ? '' : label;
      }
      setState('idle');
      let reveal;
      block.onpointerenter = () => {
        clearTimeout(reveal);
        reveal = setTimeout(() => {
          if (copyPointer.matches && block.matches(':hover')) block.classList.add('math-copy-visible');
        }, 400);
      };
      block.onpointerleave = () => {
        clearTimeout(reveal);
        block.classList.remove('math-copy-visible');
      };
      let reset;
      button.addEventListener('click', async () => {
        if (button.getAttribute('aria-busy') === 'true') return;
        clearTimeout(reset);
        button.setAttribute('aria-busy', 'true');
        try {
          await copyTex(block.dataset.tex);
          setState('copied');
        } catch {
          setState('failed');
        } finally {
          button.removeAttribute('aria-busy');
          reset = setTimeout(() => { setState('idle'); }, 2000);
        }
      });
      block.classList.add('math-copy-ready');
      block.prepend(button);
    });
  }

  addCopyButtons();
  copyPointer.addEventListener('change', addCopyButtons);
  document.addEventListener('DOMContentLoaded', addCopyButtons);
  document.addEventListener('pjax:complete', addCopyButtons);

  function equationTarget(hash) {
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return null; }
    if (!id.includes('-mjx-eqn:')) return null;
    const target = document.getElementById(id);
    return target?.closest('.math-enhance') ? target : null;
  }

  function center(target, smooth = false) {
    // An AMS align block can contain many numbered rows; use the target label
    // position rather than the middle of the entire block.
    const box = target.getBoundingClientRect();
    const top = window.scrollY + box.top + box.height / 2 - window.innerHeight / 2;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: Math.max(0, top), behavior: smooth && !reducedMotion ? 'smooth' : 'instant' });
  }

  document.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link?.closest('.math-enhance') || link.hasAttribute('download') || link.getAttribute('target') === '_blank') return;
    const url = new URL(link.getAttribute('href'), location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return;
    const target = equationTarget(url.hash);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    if (location.hash !== url.hash) history.pushState(history.state, '', url.href);
    center(target, true);
  }, true);

  const followHash = () => {
    const target = equationTarget(location.hash);
    if (target) requestAnimationFrame(() => center(target));
  };
  window.addEventListener('hashchange', followHash);
  window.addEventListener('load', followHash);
  document.addEventListener('pjax:complete', followHash);
  if (document.readyState === 'complete') followHash();
})();
