/**
 * advanced-validator.js
 * Gestisce le validazioni avanzate e incrociate con feedback specifico.
 */
(function() {
  if (!window.CodiceFiscaleCalculator || !window.Dom || !window.Modal) {
    return console.error("ERRORE CRITICO: Dipendenze mancanti per AdvancedValidator.");
  }
  
  const { qs, show, hide, setOk, setError, setWarning, clearError } = window.Dom;
  let isInitialized = false;

  const ANAGRAFICA_FIELD_IDS = [
    'field-cf', 'field-nome', 'field-cognome', 'field-datanascita', 
    'field-genere', 'field-comune-nascita', 'field-paese-estero'
  ];

  const validationStates = {
    cf: { isOverridden: false, warningState: 0, timer: null }
  };

  let anagraficaFields, cfTrigger, geoTrigger, scuolaSection, scuolaFields;

  function blockScuolaSection() {
    if (scuolaSection) scuolaSection.classList.add('section--disabled');
    if (scuolaFields) scuolaFields.forEach(field => field.disabled = true);
  }

  function unblockScuolaSection() {
    if (scuolaSection) scuolaSection.classList.remove('section--disabled');
    if (scuolaFields) scuolaFields.forEach(field => field.disabled = false);
  }
  
  function clearAllErrors() {
    const fieldIds = ['field-nome', 'field-cognome', 'field-datanascita', 'field-genere', 'field-comune-nascita', 'field-paese-estero', 'field-prov-res', 'field-prov-scuola'];
    fieldIds.forEach(id => {
      const field = qs(`#${id}`);
      if (field) clearError(field);
    });
  }

  function analizzaDiscrepanzaCF(userData, cfInserito) {
    const cfCorretto = window.CodiceFiscaleCalculator.calculate(userData);
    if (!cfCorretto) return { hasError: true, message: "Impossibile calcolare il Codice Fiscale dai dati inseriti.", fields: ['field-nome', 'field-cognome', 'field-datanascita', 'field-genere', 'field-comune-nascita', 'field-paese-estero'] };

    const cfInseritoParsed = window.CodiceFiscaleCalculator.parse(cfInserito);
    const cfCorrettoParsed = window.CodiceFiscaleCalculator.parse(cfCorretto);
    
    if (!cfInseritoParsed || !cfCorrettoParsed) return { hasError: false };

    let errors = [];
    let conflictingFieldIds = ['field-cf'];

    if (cfInseritoParsed.codiceCognome !== cfCorrettoParsed.codiceCognome) errors.push("il **cognome**"), conflictingFieldIds.push('field-cognome');
    if (cfInseritoParsed.codiceNome !== cfCorrettoParsed.codiceNome) errors.push("il **nome**"), conflictingFieldIds.push('field-nome');
    if (cfInseritoParsed.codiceAnno !== cfCorrettoParsed.codiceAnno || cfInseritoParsed.codiceMese !== cfCorrettoParsed.codiceMese || cfInseritoParsed.codiceGiorno !== cfCorrettoParsed.codiceGiorno) errors.push("la **data di nascita** o il **genere**"), conflictingFieldIds.push('field-datanascita', 'field-genere');
    if (cfInseritoParsed.codiceBelfiore !== cfCorrettoParsed.codiceBelfiore) errors.push("il **luogo di nascita**"), conflictingFieldIds.push('field-comune-nascita', 'field-paese-estero');
    
    if (errors.length === 0) return { hasError: false };
    return { hasError: true, message: "I seguenti dati non sembrano coerenti con il Codice Fiscale: " + errors.join(', ') + ". Per favore, ricontrolla.", fields: conflictingFieldIds };
  }

  function runCfValidation() {
    const state = validationStates.cf;
    // Avviso già mostrato per questi dati: non ripeterlo, lascia proseguire
    if (state.isOverridden) {
      unblockScuolaSection();
      return;
    }
    clearAllErrors();

    const userData = {
      nome: document.getElementById('nome').value,
      cognome: document.getElementById('cognome').value,
      dataNascita: document.getElementById('dataNascita').value,
      genere: document.getElementById('genere').value,
    };
    
    const isEstero = document.getElementById('esteroSi').checked;
    const luogoNascitaSelect = document.getElementById(isEstero ? 'paeseEstero' : 'comuneNascita');
    const selectedOption = luogoNascitaSelect.options[luogoNascitaSelect.selectedIndex];
    userData.codiceBelfiore = selectedOption ? selectedOption.dataset.belfiore : null;
    
    const cfInserito = Array.from(document.querySelectorAll('.cf-segment')).map(input => input.value).join('').toUpperCase();

    if (!userData.nome || !userData.cognome || !userData.dataNascita || !userData.genere || !userData.codiceBelfiore || cfInserito.length !== 16) {
      blockScuolaSection();
      return;
    }
    
    const cfCalcolato = CodiceFiscaleCalculator.calculate(userData);
    let isValid = (cfCalcolato === cfInserito) || (cfCalcolato && CodiceFiscaleCalculator.generaVariazioniOmocodia(cfCalcolato).includes(cfInserito));
    
    if (isValid) {
      state.warningState = 0;
      clearTimeout(state.timer);
      ANAGRAFICA_FIELD_IDS.forEach(id => {
        const field = qs(`#${id}`);
        if (field) setOk(field, id === 'field-cf' ? 'Dati coerenti' : '');
      });
      unblockScuolaSection();
    } else {
      // Dati non coerenti: AVVISA ma lascia continuare subito (nessun blocco, nessuna attesa)
      const risultato = analizzaDiscrepanzaCF(userData, cfInserito);
      state.isOverridden = true;
      unblockScuolaSection();

      if (risultato && risultato.hasError) {
        risultato.fields.forEach(fieldId => {
          const field = qs(`#${fieldId}`);
          if (field) setWarning(field, 'Controlla: non sembra coerente con il Codice Fiscale');
        });
        window.Modal.show(
          "Dati anagrafici da ricontrollare",
          risultato.message.replace(/\*\*/g, '').replace(' Per favore, ricontrolla.', '') +
            " Ti invitiamo a correggerli. Se preferisci, potrai modificarli anche nella pagina successiva." ,
          { closeText: "OK, continuo", countdown: 5 }
        );
      }
    }
  }

  function runGeoValidation() {
    const residenzaProv = document.getElementById('provinciaResidenza').value;
    const scuolaProv = document.getElementById('provinciaScuola').value;
    
    const fieldResidenza = qs('#field-prov-res');
    const fieldScuola = qs('#field-prov-scuola');

    if (!residenzaProv || !scuolaProv) return;

    clearError(fieldResidenza);
    clearError(fieldScuola);

    if (residenzaProv === scuolaProv) {
      setOk(fieldResidenza, 'Province coerenti');
      setOk(fieldScuola, '');
    } else {
      setWarning(fieldResidenza, 'Provincia diversa da quella della scuola');
      setWarning(fieldScuola, '');
      
      window.Modal.show(
        "Verifica Dati", 
        "La provincia di residenza non coincide con quella della scuola. Ti invitiamo a verificare che i dati siano corretti.",
        { closeText: "OK, ho capito" }
      );
    }
  }

  function onAnagraficaChange(event) {
    const state = validationStates.cf;
    state.isOverridden = false;
    state.warningState = 0;
    clearTimeout(state.timer);
    unblockScuolaSection();
    clearAllErrors();
  }
  
  function addConfirmationBeforeChange(fieldElement) {
    fieldElement.addEventListener('focus', (event) => {
      const fieldContainer = fieldElement.closest('.field');
      if (fieldContainer && fieldContainer.classList.contains('field--ok')) {
        event.preventDefault();
        fieldElement.blur(); 

        window.Modal.show(
          "Attenzione: Dati Corretti",
          "Questi dati ci risultano corretti. Sei sicuro di volerli modificare? Quest'azione causerà il reset del sondaggio.",
          {
            showProceed: true,
            closeText: "Non voglio modificarli",
            onProceed: () => {
              window.location.reload();
            },
            onClose: () => {
            }
          }
        );
      }
    });
  }

  function init() {
    if (isInitialized) return;
    
    const tryInit = () => {
      anagraficaFields = Array.from(document.querySelectorAll('#section-anagrafica input, #section-anagrafica select'));
      scuolaSection = document.getElementById('section-scuola');
      scuolaFields = Array.from(scuolaSection.querySelectorAll('input, select'));
      cfTrigger = document.getElementById('regioneScuola');
      geoTrigger = document.getElementById('provinciaScuola');
      const residenzaTrigger = document.getElementById('provinciaResidenza');

      if (!scuolaSection || !cfTrigger || !geoTrigger || anagraficaFields.length === 0 || !residenzaTrigger) {
        setTimeout(tryInit, 100);
        return;
      }

      cfTrigger.addEventListener('focus', runCfValidation);
      geoTrigger.addEventListener('change', runGeoValidation);
      residenzaTrigger.addEventListener('change', runGeoValidation);
      
      anagraficaFields.forEach(field => field.addEventListener('input', onAnagraficaChange));
      anagraficaFields.forEach(addConfirmationBeforeChange);

      isInitialized = true;
    };

    tryInit();
  }

  window.AdvancedValidator = {
    init: init
  };
})();