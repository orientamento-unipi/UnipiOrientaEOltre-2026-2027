(function() {
  let modal, modalTitle, modalBody, modalCloseBtn, modalProceedBtn, countdownEl, countdownNum;
  let currentCallbacks = {};
  let countdownTimer = null;

  // Crea (una sola volta) il cerchio del conto alla rovescia dentro la modale
  function buildCountdown() {
    countdownEl = document.createElement('div');
    countdownEl.className = 'modal-countdown';
    countdownEl.hidden = true;
    countdownEl.setAttribute('aria-live', 'polite');
    countdownEl.innerHTML =
      '<svg viewBox="0 0 100 100" aria-hidden="true">' +
        '<circle class="cd-track" cx="50" cy="50" r="44"></circle>' +
        '<circle class="cd-ring" cx="50" cy="50" r="44"></circle>' +
      '</svg>' +
      '<span class="cd-num"></span>';
    countdownNum = countdownEl.querySelector('.cd-num');
    modalTitle.insertAdjacentElement('afterend', countdownEl);
  }

  function stopCountdown() {
    clearInterval(countdownTimer);
    countdownTimer = null;
    if (countdownEl) {
      countdownEl.hidden = true;
      countdownEl.classList.remove('running', 'done');
    }
  }

  // Blocca il pulsante "lockBtn" per N secondi mostrando 5, 4, 3, 2, 1
  function startCountdown(seconds, lockBtn, finalText) {
    stopCountdown();
    let left = seconds;
    countdownEl.style.setProperty('--cd-duration', seconds + 's');
    countdownEl.hidden = false;
    // riavvia l'animazione dell'anello
    void countdownEl.offsetWidth;
    countdownEl.classList.add('running');

    const tick = () => {
      countdownNum.textContent = left;
      countdownNum.classList.remove('pop');
      void countdownNum.offsetWidth;
      countdownNum.classList.add('pop');
      lockBtn.textContent = finalText + ' (' + left + ')';
    };

    lockBtn.disabled = true;
    tick();
    countdownTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        countdownNum.textContent = '✓';
        countdownEl.classList.add('done');
        lockBtn.disabled = false;
        lockBtn.textContent = finalText;
        lockBtn.focus();
        return;
      }
      tick();
    }, 1000);
  }

  function init() {
    modal = document.getElementById('cf-check-modal');
    if (!modal) return;
    
    modalTitle = document.getElementById('modal-title');
    modalBody = document.getElementById('modal-body');
    modalCloseBtn = document.getElementById('modal-close');
    modalProceedBtn = document.getElementById('modal-proceed');
    buildCountdown();

    modalCloseBtn.addEventListener('click', () => {
      hide();
      if (currentCallbacks.onClose) {
        currentCallbacks.onClose();
      }
    });

    modalProceedBtn.addEventListener('click', () => {
      hide();
      if (currentCallbacks.onProceed) {
        currentCallbacks.onProceed();
      }
    });
  }

  /**
   * options:
   *  - showProceed, proceedText, onProceed
   *  - showClose (default true), closeText, onClose
   *  - countdown: secondi di attesa (es. 5). Blocca il pulsante "Procedi"
   *    se presente, altrimenti il pulsante di chiusura.
   */
  function show(title, message, options = {}) {
    if (!modal) return;
    stopCountdown();
    
    modalTitle.textContent = title;
    modalBody.textContent = message;
    
    modalProceedBtn.hidden = !options.showProceed;
    modalProceedBtn.disabled = false;
    modalProceedBtn.textContent = options.proceedText || "Procedi Comunque";
    
    // Nasconde il pulsante "Close" se `showClose` è esplicitamente false.
    modalCloseBtn.disabled = false;
    if (options.showClose === false) {
      modalCloseBtn.hidden = true;
    } else {
      modalCloseBtn.hidden = false;
      modalCloseBtn.textContent = options.closeText || "OK, ho capito";
    }
    
    currentCallbacks = {
      onClose: options.onClose,
      onProceed: options.onProceed
    };
    
    modal.classList.add('visible');

    if (options.countdown) {
      const lockBtn = options.showProceed ? modalProceedBtn : modalCloseBtn;
      startCountdown(options.countdown, lockBtn, lockBtn.textContent);
    }
  }

  function hide() {
    if (!modal) return;
    stopCountdown();
    modal.classList.remove('visible');
  }

  window.Modal = {
    init: init,
    show: show,
    hide: hide
  };
})();
