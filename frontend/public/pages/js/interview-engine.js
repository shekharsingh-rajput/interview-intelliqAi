// Lazy-loaded AI Interview Engine module

let interview = null;
let questionStartTime = Date.now();
let timerInterval = null;
let elapsed = 0;
let hint = '';
let hintShown = false;
let isLastQuestion = false;
let activeAbortController = null;
let isSubmitting = false;
let cameraModule = null;
let voiceModule = null;

export async function initInterviewEngine() {
  const urlId = new URLSearchParams(window.location.search).get('id');
  const raw = sessionStorage.getItem('activeInterview');

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (!urlId || String(parsed.id) === String(urlId)) {
        interview = parsed;
      }
    } catch {
      interview = null;
    }
  }

  if (!interview && urlId) {
    showLoadingOverlay(
      'Resuming your interview...',
      'Restoring your active question and progress'
    );
    try {
      const data = await apiRequest(`/interviews/${encodeURIComponent(urlId)}/resume`);
      interview = data.interview;
      sessionStorage.setItem('activeInterview', JSON.stringify(interview));
      hideLoadingOverlay();
    } catch (error) {
      hideLoadingOverlay();
      showToast(error.message || 'Unable to resume interview', 'error');
      setTimeout(() => {
        window.location.href = 'dashboard.html';
      }, 1400);
      return;
    }
  }

  if (!interview) {
    showToast('No active interview found', 'error');
    setTimeout(() => {
      window.location.href = 'dashboard.html';
    }, 1400);
    return;
  }

  isLastQuestion = interview.questionNumber >= interview.totalQuestions;

  document.getElementById('domainChip').textContent = interview.domain;
  document.getElementById('diffChip').textContent = interview.difficulty;

  renderDots();
  showQuestion(
    interview.question,
    interview.hint,
    interview.questionNumber,
    interview.totalQuestions
  );

  // Lazy-load WebRTC camera module only when camera practice is enabled
  if (interview.cameraEnabled) {
    try {
      cameraModule = await import('./camera-practice.js?v=20261218d');
      await cameraModule.startCameraPractice();
    } catch (err) {
      console.warn('Camera module failed to load:', err);
    }
  }

  bindControls();

  // Lazy-load Voice Dictation & Question Audio module
  try {
    voiceModule = await import('./voice-interview.js?v=20261219a');
    voiceModule.initVoiceControls({
      getCurrentQuestion: () => interview?.question || ''
    });
  } catch (err) {
    console.warn('Voice module failed to load:', err);
  }

  startTimer();
}

function bindControls() {
  document.getElementById('abandonBtn')?.addEventListener('click', abandonInterview);
  document.getElementById('hintToggle')?.addEventListener('click', toggleHint);
  document.getElementById('skipBtn')?.addEventListener('click', () => submitAnswer(true));
  document.getElementById('submitBtn')?.addEventListener('click', () => submitAnswer(false));
  document.getElementById('nextBtn')?.addEventListener('click', nextQuestion);

  const textarea = document.getElementById('answerTextarea');
  const wordCountEl = document.getElementById('wordCountLabel');
  textarea?.addEventListener('input', () => {
    if (wordCountEl) {
      const words = textarea.value.trim() ? textarea.value.trim().split(/\s+/).length : 0;
      wordCountEl.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
    }
  });
  textarea?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      submitAnswer(false);
    }
  });

  window.addEventListener('beforeunload', () => {
    if (cameraModule) cameraModule.stopCameraPractice();
    if (voiceModule) voiceModule.stopAllVoice();
  });
}

function renderDots() {
  const dots = document.getElementById('dotsRow');
  if (!dots) return;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < interview.totalQuestions; i++) {
    const dot = document.createElement('div');
    dot.className = `dot ${i === 0 ? 'current' : ''}`;
    dot.id = `dot-${i}`;
    frag.appendChild(dot);
  }
  dots.innerHTML = '';
  dots.appendChild(frag);
}

function updateDots(currentIdx) {
  for (let i = 0; i < interview.totalQuestions; i++) {
    const dot = document.getElementById(`dot-${i}`);
    if (!dot) continue;
    dot.className = 'dot';
    if (i < currentIdx) dot.classList.add('done');
    else if (i === currentIdx) dot.classList.add('current');
  }
}

function showQuestion(question, h, questionNumber, total) {
  if (voiceModule) voiceModule.stopAllVoice();
  document.getElementById('qTag').textContent = `Question ${questionNumber}`;
  document.getElementById('questionText').innerHTML = formatAiRichText(question);
  document.getElementById('progressText').textContent = `${questionNumber} / ${total}`;
  document.getElementById('progressFill').style.width = `${(questionNumber / total) * 100}%`;

  const textarea = document.getElementById('answerTextarea');
  textarea.value = '';
  const wordCountEl = document.getElementById('wordCountLabel');
  if (wordCountEl) wordCountEl.textContent = '0 words';
  clearAnswerError();

  hint = h || '';
  hintShown = false;
  const hintBox = document.getElementById('hintBox');
  const hintToggle = document.getElementById('hintToggle');
  hintBox.classList.remove('show');

  if (hint) {
    hintToggle.style.display = 'inline-flex';
    hintToggle.textContent = 'Show hint';
  } else {
    hintToggle.style.display = 'none';
  }

  hideFeedback();
  showQuestionArea();
  resetTimer();
  updateDots(questionNumber - 1);
  textarea.focus();
}

function toggleHint() {
  hintShown = !hintShown;
  const hintBox = document.getElementById('hintBox');
  const hintToggle = document.getElementById('hintToggle');
  if (hintShown) {
    hintBox.innerHTML = `<strong>Hint:</strong> ${formatAiRichText(hint)}`;
    hintBox.classList.add('show');
    hintToggle.textContent = 'Hide hint';
  } else {
    hintBox.classList.remove('show');
    hintToggle.textContent = 'Show hint';
  }
}

function startTimer() {
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    elapsed++;
    const m = Math.floor(elapsed / 60);
    const s = elapsed % 60;
    const timer = document.getElementById('timerText');
    const timerWrap = document.getElementById('timer');
    if (timer) {
      timer.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    if (timerWrap) {
      timerWrap.className = 'timer';
      if (elapsed > 180) timerWrap.classList.add('danger');
      else if (elapsed > 120) timerWrap.classList.add('warning');
    }
  }, 1000);
}

function resetTimer() {
  elapsed = 0;
  questionStartTime = Date.now();
  const timer = document.getElementById('timerText');
  const timerWrap = document.getElementById('timer');
  if (timer) timer.textContent = '00:00';
  if (timerWrap) timerWrap.className = 'timer';
}

let loadingStageTimer = null;

function showLoadingOverlay(
  text = 'Evaluating your answer...',
  sub = 'AI is reviewing your response',
  cycleStages = false
) {
  const overlay = document.getElementById('loadingOverlay');
  if (!overlay) return;
  overlay.innerHTML =
    typeof createIntelliqLoaderHtml === 'function'
      ? createIntelliqLoaderHtml({
          card: true,
          title: text,
          subtitle: sub,
          titleId: 'loadingText',
          subId: 'loadingSub'
        })
      : `<div class="iq-loader-card"><div class="iq-loader-title" id="loadingText">${escapeHtml(text)}</div><div class="iq-loader-sub" id="loadingSub">${escapeHtml(sub)}</div></div>`;
  overlay.classList.add('show');

  clearInterval(loadingStageTimer);
  if (cycleStages && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const stages = [
      'Reviewing your reasoning & structure...',
      'Checking edge cases & technical trade-offs...',
      'Scoring against the interview rubric...'
    ];
    let idx = 0;
    loadingStageTimer = setInterval(() => {
      idx = (idx + 1) % stages.length;
      const subEl = document.getElementById('loadingSub');
      if (subEl) subEl.textContent = stages[idx];
    }, 2200);
  }
}

function hideLoadingOverlay() {
  clearInterval(loadingStageTimer);
  loadingStageTimer = null;
  document.getElementById('loadingOverlay')?.classList.remove('show');
}

function showQuestionArea() {
  document.getElementById('questionArea').style.display = 'block';
  document.getElementById('feedbackCard').classList.remove('show');
}

function hideFeedback() {
  document.getElementById('feedbackCard').classList.remove('show');
}

function showAnswerError(message, skip) {
  const box = document.getElementById('answerErrorBox');
  if (!box) return;
  box.innerHTML = '';

  const span = document.createElement('span');
  span.textContent = message;
  box.appendChild(span);

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className = 'retry-btn';
  retryBtn.textContent = 'Retry';
  retryBtn.addEventListener('click', () => submitAnswer(skip));
  box.appendChild(retryBtn);

  box.classList.add('show');
}

function clearAnswerError() {
  const box = document.getElementById('answerErrorBox');
  if (!box) return;
  box.innerHTML = '';
  box.classList.remove('show');
}

async function submitAnswer(skip = false) {
  if (isSubmitting) return;

  if (voiceModule) {
    if (skip) {
      voiceModule.stopQuestionAudio();
    } else {
      await voiceModule.stopAllVoice();
    }
  }

  const answer = document.getElementById('answerTextarea').value.trim();
  clearAnswerError();

  if (!skip && !answer) {
    showToast('Please type or speak an answer, or use Skip', 'warning');
    return;
  }

  isSubmitting = true;
  if (activeAbortController) activeAbortController.abort();
  activeAbortController = new AbortController();

  const timeSpent = Math.floor((Date.now() - questionStartTime) / 1000);
  clearInterval(timerInterval);

  const submitBtn = document.getElementById('submitBtn');
  const skipBtn = document.getElementById('skipBtn');
  submitBtn.disabled = true;
  if (skipBtn) skipBtn.disabled = true;

  showLoadingOverlay(
    skip ? 'Moving to next prompt...' : 'Evaluating your answer...',
    skip ? 'Preparing your next technical question' : 'Reviewing your reasoning & structure...',
    !skip
  );

  try {
    const data = await apiRequest(`/interviews/${interview.id}/answer`, {
      method: 'POST',
      body: JSON.stringify({ answer: skip ? '' : answer, timeSpent }),
      timeoutMs: 45000,
      signal: activeAbortController.signal,
      onSlowRequest: () => {
        document.getElementById('loadingSub').textContent =
          'Still waiting for AI evaluation — hang tight...';
      }
    });

    hideLoadingOverlay();
    submitBtn.disabled = false;
    if (skipBtn) skipBtn.disabled = false;
    isSubmitting = false;

    if (data.completed) {
      showResults(data.interview);
    } else {
      isLastQuestion =
        data.nextQuestion.questionNumber === data.nextQuestion.totalQuestions;
      showFeedback(data.feedback);
      interview.question = data.nextQuestion.question;
      interview.hint = data.nextQuestion.hint;
      interview.questionNumber = data.nextQuestion.questionNumber;
      interview.currentQuestion = Math.max(0, data.nextQuestion.questionNumber - 1);
      interview.totalQuestions = data.nextQuestion.totalQuestions;
      sessionStorage.setItem('activeInterview', JSON.stringify(interview));
    }
  } catch (error) {
    hideLoadingOverlay();
    submitBtn.disabled = false;
    if (skipBtn) skipBtn.disabled = false;
    isSubmitting = false;
    startTimer();
    if (error.name === 'AbortError' && !error.isTimeout) return;
    showAnswerError(error.message, skip);
    showToast(error.message, 'error');
  }
}

function showFeedback(feedback) {
  document.getElementById('questionArea').style.display = 'none';

  const feedbackCard = document.getElementById('feedbackCard');
  const score = feedback.score || 0;
  const color = getScoreColor(score * 10);

  const scoreEl = document.getElementById('feedbackScore');
  scoreEl.innerHTML = `<span style="color:${color}">${escapeHtml(score)}/10</span>`;
  scoreEl.style.cssText = `background:${color}1F;border:1px solid ${color}44;padding:6px 16px;border-radius:9999px;font-family:var(--font-display);font-weight:600;font-size:18px`;

  document.getElementById('feedbackText').innerHTML = formatAiRichText(
    feedback.feedback || 'No feedback provided.'
  );

  const cols = document.getElementById('feedbackCols');
  const strengths = feedback.strengths || [];
  const improvements = feedback.improvements || [];
  cols.innerHTML =
    strengths.length || improvements.length
      ? `
      ${
        strengths.length
          ? `<div class="feedback-col">
        <div class="feedback-col-title" style="color:var(--success)">Strengths</div>
        <ul>${strengths.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
      </div>`
          : ''
      }
      ${
        improvements.length
          ? `<div class="feedback-col">
        <div class="feedback-col-title" style="color:var(--warning)">Improve On</div>
        <ul>${improvements.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>
      </div>`
          : ''
      }
    `
      : '';

  const nextBtn = document.getElementById('nextBtn');
  nextBtn.textContent = isLastQuestion ? 'Final Question →' : 'Next Question →';

  feedbackCard.classList.add('show');
  startTimer();
}

function nextQuestion() {
  showQuestion(
    interview.question,
    interview.hint,
    interview.questionNumber,
    interview.totalQuestions
  );
}

function showResults(finalInterview) {
  clearInterval(timerInterval);
  if (cameraModule) cameraModule.stopCameraPractice();
  if (voiceModule) voiceModule.stopAllVoice();

  document.getElementById('questionArea').style.display = 'none';
  document.getElementById('feedbackCard').classList.remove('show');
  document.getElementById('resultsArea').style.display = 'block';

  const score = finalInterview.overallScore;
  const color = getScoreColor(score);

  const numEl = document.getElementById('finalScoreNum');
  numEl.textContent = `${score}%`;
  numEl.style.color = color;

  const circle = document.getElementById('scoreRingCircle');
  const circumference = 314;
  const offset = circumference - (score / 100) * circumference;
  circle.style.stroke = color;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) {
    circle.style.strokeDashoffset = offset;
  } else {
    setTimeout(() => {
      circle.style.transition = 'stroke-dashoffset 1.1s ease';
      circle.style.strokeDashoffset = offset;
    }, 150);
  }

  document.getElementById('overallFeedback').innerHTML = `
    <h4>Overall Assessment</h4>
    <p>${escapeHtml(finalInterview.overallFeedback || 'Great effort! Keep practicing.')}</p>
  `;

  const strengths = finalInterview.strengths || [];
  const improve = finalInterview.areasToImprove || [];
  const resources = finalInterview.recommendedResources || [];

  document.getElementById('resultGrid').innerHTML = `
    ${
      strengths.length
        ? `<div class="result-box">
      <h4 style="color:var(--success)">Strengths</h4>
      <ul>${strengths.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
    </div>`
        : ''
    }
    ${
      improve.length
        ? `<div class="result-box">
      <h4 style="color:var(--warning)">Areas to Improve</h4>
      <ul>${improve.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>
    </div>`
        : ''
    }
    ${
      resources.length
        ? `<div class="result-box" style="grid-column:1/-1">
      <h4 style="color:var(--accent3)">Recommended Resources</h4>
      <ul>${resources.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
    </div>`
        : ''
    }
  `;

  sessionStorage.removeItem('activeInterview');
}

async function abandonInterview() {
  if (!confirm('Exit and mark this interview as abandoned? Answered questions are saved on your dashboard.')) return;
  clearInterval(timerInterval);
  if (activeAbortController) activeAbortController.abort();
  if (cameraModule) cameraModule.stopCameraPractice();
  if (voiceModule) voiceModule.stopAllVoice();
  try {
    await apiRequest(`/interviews/${interview.id}`, { method: 'DELETE' });
  } catch {
    // ignore cleanup failures on abandon
  }
  sessionStorage.removeItem('activeInterview');
  window.location.href = 'dashboard.html';
}
