/**
 * form-submit-handler.js
 * Versione finale di produzione
 */
(function() {
  document.addEventListener('DOMContentLoaded', () => {

    const submitBtn = document.getElementById('submit-btn');
    if (!submitBtn) return;
    
    let userAcknowledgedGeoWarning = false;

    const requiredFieldIds = [
      'nome', 'cognome', 'dataNascita', 'genere', 'comuneResidenza', 'plessoScuola', 'emailPrimaria'
    ];

    const checkFormCompleteness = () => {
      const allFieldsFilled = requiredFieldIds.every(id => {
        const field = document.getElementById(id);
        return field && field.value.trim() !== '';
      });
      const isEstero = document.getElementById('esteroSi').checked;
      const luogoNascitaId = isEstero ? 'paeseEstero' : 'comuneNascita';
      const luogoNascitaFilled = document.getElementById(luogoNascitaId)?.value.trim() !== '';
      const cfCompleto = document.querySelectorAll('.cf-segment');
      const cfValue = Array.from(cfCompleto).map(input => input.value).join('');
      const cfIsFilled = cfValue.length === 16;
      const emailPrimariaField = document.getElementById('emailPrimaria');
      const isEmailValid = window.Validators.isValidEmail(emailPrimariaField.value);
      submitBtn.disabled = !(allFieldsFilled && luogoNascitaFilled && cfIsFilled && isEmailValid);
    };

    const fieldsToWatch = document.querySelectorAll('form input, form select');
    fieldsToWatch.forEach(field => {
      const listener = () => {
        checkFormCompleteness();
        userAcknowledgedGeoWarning = false;
      };
      field.addEventListener('input', listener);
      field.addEventListener('change', listener);
    });

    submitBtn.addEventListener('click', async () => {
      if (submitBtn.dataset.disabledForCooldown === 'true') {
        return;
      }
      
      // Dati da ricontrollare: NON blocca. Avvisa con conto alla rovescia (5..1),
      // poi la persona può correggere oppure continuare.
      const problemFields = document.querySelectorAll('.field--error, .field--warning');
      if (problemFields.length > 0 && !userAcknowledgedGeoWarning) {
        window.Modal.show(
          "Prima di continuare",
          "Alcuni dati (evidenziati nel modulo) sembrano da ricontrollare. Ti invitiamo a correggerli. Se preferisci, potrai modificarli anche nella pagina successiva.",
          {
            showProceed: true,
            proceedText: "Continua comunque",
            closeText: "Correggo ora",
            countdown: 5,
            onProceed: () => {
              userAcknowledgedGeoWarning = true;
              submitBtn.click();
            }
          }
        );
        return;
      }
      
      try {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Verifica in corso...';
        const iscritti = await window.DataLoader.loadIscritti();
        const cfUtente = Array.from(document.querySelectorAll('.cf-segment')).map(input => input.value).join('').toUpperCase();
        
        if (iscritti && iscritti.includes(cfUtente)) {
          window.Modal.show(
            "Iscrizione già presente",
            "Il tuo Codice Fiscale risulta già registrato per questo evento. Se credi si tratti di un errore, o se vuoi modificare i tuoi dati, contatta l'organizzazione all'indirizzo email: orientamento@unipi.it",
            { closeText: "Ho capito" }
          );
          submitBtn.textContent = "Procedi all'iscrizione";
          checkFormCompleteness();
        } else {
          redirectToMicrosoftForms();
        }
      } catch (error) {
        console.error("Errore durante la verifica degli iscritti:", error);
        window.Modal.show(
          "Errore di Sistema",
          "Non è stato possibile verificare la tua iscrizione. Assicurati che il file 'data/data_iscritti.json' esista e sia accessibile. Se il problema persiste, contatta l'organizzazione.",
          { closeText: "Chiudi" }
        );
        submitBtn.disabled = false;
        submitBtn.textContent = "Procedi all'iscrizione";
      }
    });

    const redirectToMicrosoftForms = () => {
      if (!window.CONFIG || !window.CONFIG.MS_FORMS_BASE_URL || !window.CONFIG.MS_FORMS_MAPPING) {
        alert("Errore: Configurazione per Microsoft Forms non trovata.");
        return;
      }
      
      // ✅ Logica migliorata: prepariamo prima tutti i dati da inviare
      const dataToSend = {};
      
      // 1. Raccoglie i valori da tutti i campi semplici
      for (const formId of Object.keys(window.CONFIG.MS_FORMS_MAPPING)) {
        const field = document.getElementById(formId);
        if (field) {
          dataToSend[formId] = field.value;
        }
      }
      
      // 2. Gestisce i casi speciali
      const cfValue = Array.from(document.querySelectorAll('.cf-segment')).map(input => input.value).join('');
      if (cfValue.length === 16) {
        dataToSend.codiceFiscale = cfValue.toUpperCase();
      }

      // 3. ✅ ECCO LA NUOVA LOGICA PER I NATI ALL'ESTERO
      const isEstero = document.getElementById('esteroSi').checked;
      if (isEstero) {
        const paeseNascita = document.getElementById('paeseEstero').value;
        // Invia il nome del paese a entrambi i campi del Form
        dataToSend.luogoNascita = paeseNascita;      // Questo andrà nel campo "Città di nascita"
        dataToSend.provinciaNascita = paeseNascita;  // Questo andrà nel campo "Provincia di nascita"
      } else {
        // Per i nati in Italia, i valori vengono presi dai rispettivi campi
        dataToSend.luogoNascita = document.getElementById('comuneNascita').value;
        dataToSend.provinciaNascita = document.getElementById('provinciaNascita').value;
      }

      // 4. Costruisce l'URL finale
      const { MS_FORMS_BASE_URL, MS_FORMS_MAPPING } = window.CONFIG;
      let finalUrl = MS_FORMS_BASE_URL;

      for (const [formId, msFormsId] of Object.entries(MS_FORMS_MAPPING)) {
        const value = dataToSend[formId];
        if (value) {
          finalUrl += `&${msFormsId}=${encodeURIComponent(value)}`;
        }
      }
      
      window.location.href = finalUrl;
    };
    
  });
})();
