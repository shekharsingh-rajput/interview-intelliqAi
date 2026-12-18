// Lazy-loaded Voice Answer (MediaRecorder + Groq Whisper transcription) & Question Read-Aloud (SpeechSynthesis)
// Uses MediaRecorder -> /api/interviews/transcribe so voice works reliably in Brave, Chrome, Edge, Firefox, and Safari.

let mediaStream = null;
let mediaRecorder = null;
let audioChunks = [];
let selectedMimeType = '';
let recordingTimer = null;
let recordingSeconds = 0;
let isRecording = false;
let isTranscribing = false;
let activeStopPromise = null;
let audioCtx = null;
let analyserRAF = null;

// Fallback Web Speech API state (only used when MediaRecorder is unavailable)
let recognition = null;
let shouldKeepListening = false;
let interimText = '';

let isSpeakingQuestion = false;
let onTranscriptUpdate = null;

const MAX_RECORDING_SECONDS = 180; // 3 minutes

function getSpeechRecognitionCtor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function isMediaRecorderSupported() {
  return Boolean(
    navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof window.MediaRecorder === 'function'
  );
}

export function isVoiceInputSupported() {
  return isMediaRecorderSupported() || Boolean(getSpeechRecognitionCtor());
}

export function isSpeechOutputSupported() {
  return 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

function pickSupportedAudioMime() {
  if (typeof window.MediaRecorder?.isTypeSupported !== 'function') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg'
  ];
  return candidates.find((m) => window.MediaRecorder.isTypeSupported(m)) || '';
}

function formatClock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function setVoiceStatus(active, message, busy = false) {
  const btn = document.getElementById('voiceMicBtn');
  const label = document.getElementById('voiceMicLabel');
  const statusBar = document.getElementById('voiceStatusBar');
  const statusText = document.getElementById('voiceStatusText');
  const dot = statusBar?.querySelector('.voice-dot');

  if (btn && label) {
    btn.classList.toggle('recording', active && !busy);
    btn.disabled = busy;
    btn.setAttribute('aria-pressed', active && !busy ? 'true' : 'false');
    if (busy) {
      label.textContent = 'Transcribing...';
    } else {
      label.textContent = active ? 'Stop Voice' : 'Speak Answer';
    }
  }

  if (dot) {
    dot.style.transform = '';
    dot.style.opacity = '';
  }

  if (statusBar && statusText) {
    if (active || busy) {
      statusBar.classList.add('active');
      statusText.textContent = message || 'Listening... speak your answer clearly';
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

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

function cleanupMicResources() {
  if (recordingTimer) {
    clearInterval(recordingTimer);
    recordingTimer = null;
  }
  if (analyserRAF) {
    cancelAnimationFrame(analyserRAF);
    analyserRAF = null;
  }
  if (audioCtx) {
    audioCtx.close().catch(() => {});
    audioCtx = null;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
}

function startLevelPulse(stream) {
  try {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    audioCtx = new AudioContextCtor();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const dot = document.querySelector('#voiceStatusBar .voice-dot');

    const tick = () => {
      if (!isRecording || !dot) return;
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      const avg = sum / data.length;
      const scale = 1 + Math.min(0.85, avg / 55);
      dot.style.transform = `scale(${scale.toFixed(2)})`;
      dot.style.opacity = avg > 6 ? '1' : '0.65';
      analyserRAF = requestAnimationFrame(tick);
    };
    tick();
  } catch {
    // Non-critical visual enhancement
  }
}

async function transcribeBlob(blob, mimeType) {
  if (!blob || blob.size < 250) {
    showToast("Didn't catch any audio. Please check your microphone and try again.", 'warning');
    return;
  }

  isTranscribing = true;
  setVoiceStatus(true, 'Transcribing your answer with AI...', true);

  try {
    const base64Audio = await blobToBase64(blob);
    const data = await apiRequest('/interviews/transcribe', {
      method: 'POST',
      timeoutMs: 45000,
      body: JSON.stringify({
        audio: base64Audio,
        mimeType: mimeType || blob.type || 'audio/webm'
      })
    });

    const text = String(data?.text || '').trim();
    if (!text) {
      showToast("No speech detected in the recording. Please try speaking closer to your mic.", 'warning');
      return;
    }

    appendFinalTranscript(text);
    showToast('Voice answer transcribed into the box below.', 'success');
  } catch (err) {
    showToast(err?.message || 'Failed to transcribe voice recording.', 'error');
  } finally {
    isTranscribing = false;
    setVoiceStatus(false, '', false);
  }
}

async function startRecorderVoice() {
  stopQuestionAudio();

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });
  } catch (err) {
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      showToast('Microphone permission denied. Please allow microphone access in your browser.', 'error');
    } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      showToast('No microphone found on this device.', 'error');
    } else {
      showToast('Unable to access microphone: ' + (err?.message || 'unknown error'), 'error');
    }
    return;
  }

  selectedMimeType = pickSupportedAudioMime();
  audioChunks = [];

  try {
    mediaRecorder = selectedMimeType
      ? new window.MediaRecorder(mediaStream, { mimeType: selectedMimeType })
      : new window.MediaRecorder(mediaStream);
  } catch {
    mediaRecorder = new window.MediaRecorder(mediaStream);
    selectedMimeType = mediaRecorder.mimeType || '';
  }

  mediaRecorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      audioChunks.push(event.data);
    }
  };

  isRecording = true;
  recordingSeconds = 0;
  setVoiceStatus(true, `Recording 00:00 · Click Stop Voice when finished`, false);
  startLevelPulse(mediaStream);

  recordingTimer = setInterval(() => {
    recordingSeconds += 1;
    setVoiceStatus(
      true,
      `Recording ${formatClock(recordingSeconds)} · Click Stop Voice when finished`,
      false
    );
    if (recordingSeconds >= MAX_RECORDING_SECONDS) {
      showToast('Reached 3-minute recording limit — transcribing now.', 'info');
      stopVoiceInput();
    }
  }, 1000);

  mediaRecorder.start(250);
}

function stopRecorderVoice() {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') {
    isRecording = false;
    cleanupMicResources();
    if (!isTranscribing) setVoiceStatus(false, '', false);
    return activeStopPromise || Promise.resolve();
  }

  if (activeStopPromise) return activeStopPromise;

  const recorder = mediaRecorder;
  const mime = selectedMimeType || recorder.mimeType || 'audio/webm';
  isRecording = false;

  activeStopPromise = new Promise((resolve) => {
    recorder.onstop = async () => {
      const chunks = audioChunks.slice();
      audioChunks = [];
      mediaRecorder = null;
      cleanupMicResources();

      const blob = new Blob(chunks, { type: mime });
      await transcribeBlob(blob, mime);
      activeStopPromise = null;
      resolve();
    };
    try {
      recorder.stop();
    } catch {
      cleanupMicResources();
      setVoiceStatus(false, '', false);
      activeStopPromise = null;
      resolve();
    }
  });

  return activeStopPromise;
}

// --- Fallback Web Speech API (only if MediaRecorder isn't available) ---
function startSpeechApiFallback() {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    showToast('Voice input is not supported in this browser.', 'warning');
    return;
  }

  stopQuestionAudio();
  shouldKeepListening = true;
  interimText = '';

  const launch = () => {
    if (!shouldKeepListening) return;
    recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'en-US';

    recognition.onstart = () => {
      isRecording = true;
      setVoiceStatus(true, interimText || 'Listening... speak your answer clearly', false);
    };

    recognition.onresult = (event) => {
      let latestInterim = '';
      let committed = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const t = res[0]?.transcript || '';
        if (res.isFinal) committed += (committed ? ' ' : '') + t.trim();
        else latestInterim += t;
      }
      if (committed) appendFinalTranscript(committed);
      interimText = latestInterim.trim();
      const statusText = document.getElementById('voiceStatusText');
      if (statusText && isRecording) {
        statusText.textContent = interimText || 'Listening... speak your answer clearly';
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error || '';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        shouldKeepListening = false;
        isRecording = false;
        setVoiceStatus(false, '', false);
        showToast('Microphone permission denied. Please allow mic access.', 'error');
      } else if (code === 'network') {
        shouldKeepListening = false;
        isRecording = false;
        setVoiceStatus(false, '', false);
        showToast('Browser speech service unavailable (common in Brave or offline).', 'error');
      } else if (code === 'audio-capture') {
        shouldKeepListening = false;
        isRecording = false;
        setVoiceStatus(false, '', false);
        showToast('No microphone detected on this device.', 'error');
      }
    };

    recognition.onend = () => {
      if (interimText.trim()) {
        appendFinalTranscript(interimText);
        interimText = '';
      }
      if (shouldKeepListening) {
        setTimeout(launch, 250);
        return;
      }
      isRecording = false;
      setVoiceStatus(false, '', false);
    };

    try {
      recognition.start();
    } catch {
      shouldKeepListening = false;
      isRecording = false;
      setVoiceStatus(false, '', false);
    }
  };

  launch();
}

function stopSpeechApiFallback() {
  shouldKeepListening = false;
  if (interimText.trim()) {
    appendFinalTranscript(interimText);
    interimText = '';
  }
  isRecording = false;
  if (recognition) {
    try {
      recognition.stop();
    } catch {
      // ignore
    }
    recognition = null;
  }
  setVoiceStatus(false, '', false);
}

// --- Public API ---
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

  if (isRecording) {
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
  if (isMediaRecorderSupported() && (mediaRecorder || activeStopPromise)) {
    return stopRecorderVoice();
  }
  if (recognition || shouldKeepListening) {
    stopSpeechApiFallback();
  } else if (!isTranscribing) {
    setVoiceStatus(false, '', false);
  }
  return Promise.resolve();
}

export function startVoiceInput() {
  if (isTranscribing) return;
  if (isMediaRecorderSupported()) {
    startRecorderVoice();
    return;
  }
  startSpeechApiFallback();
}

export function toggleVoiceInput() {
  if (isTranscribing) return;
  if (isRecording || shouldKeepListening) {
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
      micBtn.title = 'Voice recording is not supported in this browser';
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

export async function stopAllVoice() {
  stopQuestionAudio();
  await stopVoiceInput();
}
