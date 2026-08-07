/* assets/js/main.js — DOM wiring only. All valuation logic lives in gapcheck.js. */
(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- mobile nav ---------- */
  const navToggle = document.querySelector('.nav-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  if (navToggle && mobileNav) {
    navToggle.addEventListener('click', () => {
      const open = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!open));
      mobileNav.hidden = open;
    });
    mobileNav.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        navToggle.setAttribute('aria-expanded', 'false');
        mobileNav.hidden = true;
      });
    });
  }

  /* ---------- tabs ---------- */
  const tabs = document.querySelectorAll('.tool-card__tab');
  const panels = {
    'total-loss': document.getElementById('panel-total-loss'),
    dv: document.getElementById('panel-dv')
  };

  tabs.forEach(tab => {
    tab.addEventListener('click', () => activateTab(tab.dataset.tab));
    tab.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const arr = Array.from(tabs);
      const i = arr.indexOf(tab);
      const next = e.key === 'ArrowRight' ? arr[(i + 1) % arr.length] : arr[(i - 1 + arr.length) % arr.length];
      next.focus();
      activateTab(next.dataset.tab);
    });
  });

  function activateTab(name) {
    tabs.forEach(t => {
      const active = t.dataset.tab === name;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
      t.tabIndex = active ? 0 : -1;
    });
    Object.entries(panels).forEach(([key, panel]) => {
      panel.hidden = key !== name;
    });
  }

  /* ---------- VIN plate ---------- */
  const GROUPS = [3, 5, 1, 8]; // WMI · VDS · check digit · VIS

  function initVinPlate(root) {
    const input = root.querySelector('.vin-plate__input');
    const cells = root.querySelector('[data-cell-container]');
    const panel = root.closest('form');
    const yearCaption = panel.querySelector('[data-vin-year]');
    const errorEl = panel.querySelector('[data-vin-error]');

    function render() {
      const raw = input.value.toUpperCase();
      if (input.value !== raw) input.value = raw;

      cells.innerHTML = '';
      let idx = 0;
      GROUPS.forEach((size, gi) => {
        for (let j = 0; j < size; j++) {
          const span = document.createElement('span');
          const ch = raw[idx] || '';
          span.className = 'vin-cell';
          span.textContent = ch || '\u00B7';
          if (!ch) span.classList.add('vin-cell--placeholder');
          if (idx === 9) span.classList.add('vin-cell--year');
          if (j === size - 1 && gi < GROUPS.length - 1) span.classList.add('vin-cell--group-gap');
          cells.appendChild(span);
          idx++;
        }
      });

      const yearChar = raw[9];
      if (yearChar && Object.prototype.hasOwnProperty.call(window.GapCheck.YEAR_TABLE, yearChar)) {
        yearCaption.hidden = false;
        yearCaption.innerHTML = 'MODEL YEAR &middot; <strong>' + window.GapCheck.YEAR_TABLE[yearChar] + '</strong>';
      } else {
        yearCaption.hidden = true;
      }
    }

    input.addEventListener('input', () => {
      errorEl.hidden = true;
      render();
    });
    input.addEventListener('paste', () => {
      setTimeout(render, 0);
    });

    render();
  }

  document.querySelectorAll('[data-vin-plate]').forEach(initVinPlate);

  /* ---------- number formatting ---------- */
  function liveFormatNumber(el) {
    el.addEventListener('input', () => {
      const digits = el.value.replace(/[^\d]/g, '');
      el.value = digits ? Number(digits).toLocaleString('en-US') : '';
    });
  }
  document.querySelectorAll('[data-mileage], [data-offer], [data-repair]').forEach(liveFormatNumber);

  function toNumber(el) {
    return parseInt((el.value || '0').replace(/[^\d]/g, ''), 10) || 0;
  }

  /* ---------- masked VIN markup ---------- */
  function maskedVinHtml(vin) {
    const { front, mid, back } = window.GapCheck.maskVinMiddle(vin);
    return (
      '<span class="mono">' + front + '</span>' +
      '<span class="vin-mask mono" aria-hidden="true">' + mid + '</span>' +
      '<span class="sr-only">VIN partially withheld</span>' +
      '<span class="mono">' + back + '</span>'
    );
  }

  /* ---------- comp rows ---------- */
  function compRowHtml(comp) {
    return (
      '<div class="comp-row">' +
        '<div>' +
          '<div class="comp-row__title">' + comp.year + ' ' + comp.model + ' ' + comp.trim + '</div>' +
          '<div class="comp-row__vin">VIN ' + maskedVinHtml(comp.vin) + '</div>' +
        '</div>' +
        '<div class="comp-row__meta">' + comp.mileage.toLocaleString('en-US') + ' mi</div>' +
        '<div class="comp-row__meta">' + comp.location + ', OH &middot; ' + comp.distance + ' mi</div>' +
        '<div class="comp-row__meta">' + comp.source + ' &middot; ' + comp.daysListed + 'd listed</div>' +
        '<div class="comp-row__price">' + window.GapCheck.formatMoney(comp.price) + '</div>' +
      '</div>'
    );
  }

  /* ---------- animation helpers ---------- */
  function revealComps(container) {
    const rows = container.querySelectorAll('.comp-row');
    if (prefersReducedMotion) {
      rows.forEach(r => r.classList.add('is-visible'));
      return;
    }
    rows.forEach((row, i) => {
      setTimeout(() => row.classList.add('is-visible'), i * 90);
    });
  }

  function countUp(el, target, duration) {
    if (prefersReducedMotion) {
      el.textContent = window.GapCheck.formatMoney(target);
      return;
    }
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      const value = Math.round(target * eased);
      el.textContent = window.GapCheck.formatMoney(value);
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- result rendering: total loss ---------- */
  function renderTotalLossResult(container, result) {
    const d = result.decoded;
    const subjectLine =
      d.year + ' ' + d.make + ' ' + d.model + ' ' + d.trim + ' &middot; ' +
      result.mileage.toLocaleString('en-US') + ' mi &middot; VIN ' + maskedVinHtml(d.vin);

    const compsHtml = result.comps.map(compRowHtml).join('');

    const isGapState = result.state.key === 'gap';
    const headingHtml = isGapState
      ? 'Estimated gap: <span class="gap-num" data-target="' + result.gap + '">$0</span>'
      : escapeHtml(result.state.heading);

    container.innerHTML =
      '<p class="result-card__eyebrow">Preliminary estimate &middot; not a certified appraisal</p>' +
      '<p class="result-card__subject mono">' + subjectLine + '</p>' +

      '<div>' +
        '<p class="result-card__section-title">Comparable vehicles located in Ohio</p>' +
        '<div class="comps-table" data-comps>' + compsHtml + '</div>' +
      '</div>' +

      '<div class="value-block">' +
        '<span class="value-block__label">Estimated actual cash value</span>' +
        '<span class="value-block__num">' + window.GapCheck.formatMoney(result.value) + '</span>' +
        '<span class="value-block__sub">Range ' + window.GapCheck.formatMoney(result.range.low) + ' &ndash; ' + window.GapCheck.formatMoney(result.range.high) + '</span>' +
      '</div>' +

      '<div class="value-block">' +
        '<span class="value-block__label">Insurer&rsquo;s offer</span>' +
        '<span class="value-block__num">' + window.GapCheck.formatMoney(result.offer) + '</span>' +
      '</div>' +

      '<div class="gap-figure-block">' +
        '<p class="gap-heading gap-figure" style="color:var(' + result.state.colorVar + ')">' + headingHtml + '</p>' +
        '<p class="gap-sentence">' + escapeHtml(result.state.sentence) + '</p>' +
      '</div>' +

      '<div class="result-card__cta">' +
        '<a class="btn btn--primary" href="#contact">Order a certified report &mdash; $500, same day</a>' +
        '<a class="result-card__cta-link" href="tel:+15135550142">Or call (513) 555-0142</a>' +
      '</div>' +

      '<p class="demo-marker">DEMO BUILD &middot; comparable records shown are illustrative and are not live market data.</p>' +
      '<p class="result-card__disclaimer">Preliminary estimate only. Not an appraisal or a certified opinion of value.</p>';

    revealComps(container);
    if (isGapState) {
      const numEl = container.querySelector('.gap-num');
      if (numEl) countUp(numEl, result.gap, 600);
    }
  }

  /* ---------- result rendering: diminished value ---------- */
  function renderDVResult(container, result) {
    const d = result.decoded;
    const subjectLine =
      d.year + ' ' + d.make + ' ' + d.model + ' ' + d.trim + ' &middot; ' +
      result.mileage.toLocaleString('en-US') + ' mi &middot; VIN ' + maskedVinHtml(d.vin);

    const compsHtml = result.comps.map(compRowHtml).join('');

    const zeroNote = result.miZero
      ? '<p class="gap-sentence">Vehicles over 100,000 miles rarely support a diminished value claim under the standard market formula. Call us if the vehicle is unusual &mdash; collector, low-production, or recently restored.</p>'
      : '';

    container.innerHTML =
      '<p class="result-card__eyebrow">Preliminary estimate &middot; not a certified appraisal</p>' +
      '<p class="result-card__subject mono">' + subjectLine + '</p>' +

      '<div>' +
        '<p class="result-card__section-title">Comparable vehicles with clean history</p>' +
        '<div class="comps-table" data-comps>' + compsHtml + '</div>' +
      '</div>' +

      '<div class="gap-figure-block">' +
        '<p class="gap-heading gap-figure" style="color:var(--navy)">' +
          'Estimated diminished value: <span class="gap-num" data-target="' + result.estimatedDV + '">$0</span>' +
        '</p>' +
        zeroNote +
      '</div>' +

      '<div class="result-card__cta">' +
        '<a class="btn btn--primary" href="#contact">Order a certified report &mdash; $500, same day</a>' +
        '<a class="result-card__cta-link" href="tel:+15135550142">Or call (513) 555-0142</a>' +
      '</div>' +

      '<p class="demo-marker">DEMO BUILD &middot; comparable records shown are illustrative and are not live market data.</p>' +
      '<p class="result-card__disclaimer">Preliminary estimate only. Not an appraisal or a certified opinion of value.</p>';

    revealComps(container);
    const numEl = container.querySelector('.gap-num');
    if (numEl) countUp(numEl, result.estimatedDV, 600);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /* ---------- form submission ---------- */
  function wireForm(formId, kind) {
    const form = document.getElementById(formId);
    if (!form) return;
    const submitBtn = form.querySelector('[data-submit]');
    const submitLabel = form.querySelector('[data-submit-label]');
    const resultEl = form.querySelector('[data-result]');
    const vinInput = form.querySelector('.vin-plate__input');
    const errorEl = form.querySelector('[data-vin-error]');

    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const vin = vinInput.value;
      const mileageEl = form.querySelector('[data-mileage]');
      const mileage = toNumber(mileageEl);

      let result;
      if (kind === 'total-loss') {
        const offerEl = form.querySelector('[data-offer]');
        result = window.GapCheck.runTotalLoss(vin, mileage, toNumber(offerEl));
      } else {
        const repairEl = form.querySelector('[data-repair]');
        const severityEl = form.querySelector('[data-severity]');
        result = window.GapCheck.runDiminishedValue(vin, mileage, toNumber(repairEl), severityEl.value);
      }

      if (!result.valid) {
        errorEl.textContent = result.message;
        errorEl.hidden = false;
        resultEl.hidden = true;
        vinInput.focus();
        return;
      }
      errorEl.hidden = true;

      submitBtn.disabled = true;
      submitLabel.textContent = 'Checking comparable listings\u2026';

      const delay = prefersReducedMotion ? 0 : 700;
      setTimeout(() => {
        submitBtn.disabled = false;
        submitLabel.textContent = 'Run gap check';
        resultEl.hidden = false;
        if (kind === 'total-loss') {
          renderTotalLossResult(resultEl, result);
        } else {
          renderDVResult(resultEl, result);
        }
        resultEl.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'nearest' });
      }, delay);
    });
  }

  wireForm('panel-total-loss', 'total-loss');
  wireForm('panel-dv', 'dv');
})();
