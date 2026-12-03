import { createNumberFormat } from './number-format.js';

const format = createNumberFormat({ maximumFractionDigits: 6 });
const typingDelay = 650;

export function numericLimitMessage(input, unit = '') {
  const { rangeUnderflow, rangeOverflow } = input.validity;
  const bound = value => `${format.format(Number(value))}${unit === '°' ? unit : unit ? ` ${unit}` : ''}`;
  if (rangeUnderflow) return `Minimum: ${bound(input.min)}.`;
  if (rangeOverflow) return `Maximum: ${bound(input.max)}.`;
  return '';
}

export function watchNumericLimits(messageFor, onSettled) {
  const feedback = document.createElement('span');
  feedback.id = 'numeric-limit-feedback';
  feedback.className = 'numeric-limit-feedback';
  feedback.setAttribute('role','status');
  let described, shownFor, pending, timer;

  function clearFeedback() {
    shownFor = undefined;
    if (described) {
      const ids = (described.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(id => id && id !== feedback.id);
      if (ids.length) described.setAttribute('aria-describedby',ids.join(' '));
      else described.removeAttribute('aria-describedby');
      described = undefined;
    }
    feedback.remove();
    feedback.textContent = '';
  }

  function show(input) {
    shownFor = input;
    const message = input.isConnected && messageFor(input);
    if (!message) return;
    const anchor = input.closest('.number, .bom-quote') ?? input;
    anchor.after(feedback);
    feedback.textContent = message;
    const ids = input.getAttribute('aria-describedby');
    input.setAttribute('aria-describedby',ids ? `${ids} ${feedback.id}` : feedback.id);
    described = input;
  }

  function settle(input) {
    clearTimeout(timer);
    pending = undefined;
    onSettled(input);
    show(input);
  }

  document.addEventListener('input', ({target}) => {
    if (!(target instanceof HTMLInputElement) || target.type !== 'number') return;
    if (pending && pending !== target) settle(pending);
    clearTimeout(timer);
    clearFeedback();
    if (document.activeElement === target) {
      pending = target;
      timer = setTimeout(() => settle(target),typingDelay);
    } else {
      pending = undefined;
      queueMicrotask(() => {
        if (!pending) {
          clearFeedback();
          show(target);
        }
      });
    }
  },true);
  document.addEventListener('focusout', ({target}) => {
    if (pending === target) settle(target);
  });
  document.addEventListener('change', ({target}) => {
    if (!(target instanceof HTMLInputElement) || target.type !== 'number') return;
    if (pending === target) settle(target);
    else {
      clearFeedback();
      show(target);
    }
  });
  document.addEventListener('reset', ({target}) => {
    if (pending?.form === target) {
      clearTimeout(timer);
      pending = undefined;
    }
    if (described?.form === target) clearFeedback();
  },true);
  document.addEventListener('close', ({target}) => {
    if (described && target.contains(described)) clearFeedback();
  },true);
  return {
    pending: () => pending,
    refresh(form) {
      if (shownFor?.form !== form) return;
      const input = shownFor;
      clearFeedback();
      show(input);
    }
  };
}
