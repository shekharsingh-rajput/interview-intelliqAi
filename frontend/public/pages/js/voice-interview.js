// Lazy-loaded Voice Answer (SpeechRecognition) & Question Read-Aloud (SpeechSynthesis)

let recognition = null;
let isListening = false;
let shouldKeepListening = false;
let interimText = '';
let isSpeakingQuestion = false;
let onTranscriptUpdate = null;

function getSpeechRecognitionCtor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isVoiceInputSupported() {
  return Boolean(getSpeechRecognitionCtor());
}

export function isSpeechOutputSupported() {
  return 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

function setMicButtonState(listening) {
  const btn = document.getElementById('voiceMicBtn');
  const label = document.getElementById('voiceMicLabel');
  const statusBar = document.getElementById('voiceStatusBar');
  const statusText = document.getElementById('voiceStatusText');
  if (!btn || !label) return;

  btn.classList.toggle('recording', listening);
  btn.setAttribute('aria-pressed', listening ? 'true' : 'false');
  label.textContent = listening ? 'Stop Voice' : 'Speak Answer';

  if (statusBar && statusText) {
    if (listening) {
      statusBar.classList.add('active');
      statusText.textContent = interimText || 'Listening... speak your answer clearly';
    } else {
      statusBar.classList.remove('active');
      statusText.textContent = '';
    }
  }
}

function setSpeakButtonState(speaking) {
  isSpeakingQuestion = speaking;
  const btn = document.getElementById('readQuestionBtn');
  const label = document.getElementById('readQuestionLabel');
  if (!btn || !label) return;
  btn.classList.toggle('speaking', speaking);
  btn.setAttribute('aria-pressed', speaking ? 'true' : 'false');
  label.textContent = speaking ? 'Stop Audio' : 'Listen';
}

function appendFinalTranscript(text) {
  const clean = (text || '').trim();
  if (!clean) return;
  const textarea = document.getElementById('answerTextarea');
  if (!textarea) return;

  const current = textarea.value;
  const needsSpace = current.length > 0 && !/[\s\n]$/.test(current);
  const formatted =
    current.length === 0 || /[.!?]\s*$/.test(current)
      ? clean.charAt(0).toUpperCase() + clean.slice(1)
      : clean;

  textarea.value = current + (needsSpace ? ' ' : '') + formatted;
  textarea.scrollTop = textarea.scrollHeight;
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  if (typeof onTranscriptUpdate === 'function') onTranscriptUpdate(textarea.value);
}

export function stopQuestionAudio() {
  if (isSpeechOutputSupported() && (window.speechSynthesis.speaking || isSpeakingQuestion)) {
    window.speechSynthesis.cancel();
  }
  setSpeakButtonState(false);
}

export function toggleQuestionAudio(rawQuestionText) {
  if (!isSpeechOutputSupported()) {
    showToast('Audio read-aloud is not supported in this browser', 'warning');
    return;
  }

  if (isSpeakingQuestion || window.speechSynthesis.speaking) {
    stopQuestionAudio();
    return;
  }

  // Pause mic while speaking so TTS does not feed back into dictation
  if (isListening) {
    stopVoiceInput();
  }

  const spokenText = String(rawQuestionText || '')
    .replace(/```[\w+-]*\n?([\s\S]*?)```/g, ' See the code snippet on screen. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (!spokenText) return;

  window.speechSynthesis.cancel();
  const utterance = new window.SpeechSynthesisUtterance(spokenText);
  utterance.rate = 0.98;
  utterance.pitch = 1;
  utterance.onstart = () => setSpeakButtonState(true);
  utterance.onend = () => setSpeakButtonState(false);
  utterance.onerror = () => setSpeakButtonState(false);

  setSpeakButtonState(true);
  window.speechSynthesis.speak(utterance);
}

export function stopVoiceInput() {
  shouldKeepListening = false;
  if (interimText.trim()) {
    appendFinalTranscript(interimText);
    interimText = '';
  }
  isListening = false;
  if (recognition) {
    try {
      recognition.stop();
    } catch {
      // ignore if already stopped
    }
  }
  setMicButtonState(false);
}

export function startVoiceInput() {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    showToast('Voice dictation is not supported in this browser. Try Chrome, Edge, or Safari.', 'warning');
    return;
  }

  stopQuestionAudio();

  if (!recognition) {
    recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'en-US';

    recognition.onstart = () => {
      isListening = true;
      setMicButtonState(true);
    };

    recognition.onresult = (event) => {
      let latestInterim = '';
      let committedChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript || '';
        if (res.isFinal) {
          committedChunk += (committedChunk ? ' ' : '') + transcript.trim();
        } else {
          latestInterim += transcript;
        }
      }

      if (committedChunk) {
        appendFinalTranscript(committedChunk);
      }

      interimText = latestInterim.trim();
      const statusText = document.getElementById('voiceStatusText');
      if (statusText && isListening) {
        statusText.textContent = interimText || 'Listening... speak your answer clearly';
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error || '';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        shouldKeepListening = false;
        isListening = false;
        setMicButtonState(false);
        showToast('Microphone permission denied. Please allow mic access in your browser.', 'error');
      } else if (code === 'audio-capture') {
        shouldKeepListening = false;
        isListening = false;
        setMicButtonState(false);
        showToast('No microphone detected on this device.', 'error');
      } else if (code === 'no-speech') {
        // Keep listening quietly when user pauses to think
      } else if (code !== 'aborted') {
        shouldKeepListening = false;
        isListening = false;
        setMicButtonState(false);
        showToast('Voice recognition stopped. Click Speak Answer to resume.', 'warning');
      }
    };

    recognition.onend = () => {
      if (interimText.trim()) {
        appendFinalTranscript(interimText);
        interimText = '';
      }
      if (shouldKeepListening) {
        try {
          recognition.start();
          return;
        } catch {
          shouldKeepListening = false;
        }
      }
      isListening = false;
      setMicButtonState(false);
    };
  }

  shouldKeepListening = true;
  interimText = '';
  try {
    recognition.start();
  } catch (err) {
    if (err?.name !== 'InvalidStateError') {
      shouldKeepListening = false;
      isListening = false;
      setMicButtonState(false);
      showToast('Could not start microphone dictation', 'error');
    }
  }
}

export function toggleVoiceInput() {
  if (isListening || shouldKeepListening) {
    stopVoiceInput();
  } else {
    startVoiceInput();
  }
}

export function initVoiceControls({ getCurrentQuestion, onUpdate } = {}) {
  onTranscriptUpdate = onUpdate || null;
  const micBtn = document.getElementById('voiceMicBtn');
  const readBtn = document.getElementById('readQuestionBtn');

  if (micBtn) {
    if (!isVoiceInputSupported()) {
      micBtn.title = 'Voice dictation requires Chrome, Edge, or Safari';
      micBtn.classList.add('unsupported');
    }
    micBtn.addEventListener('click', toggleVoiceInput);
  }

  if (readBtn) {
    if (!isSpeechOutputSupported()) {
      readBtn.style.display = 'none';
    } else {
      readBtn.addEventListener('click', () => {
        const q = typeof getCurrentQuestion === 'function' ? getCurrentQuestion() : '';
        toggleQuestionAudio(q);
      });
    }
  }
}

export function stopAllVoice() {
  stopVoiceInput();
  stopQuestionAudio();
}
