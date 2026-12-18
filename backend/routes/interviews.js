const express = require('express');
const { protect } = require('../middleware/auth');
const Interview = require('../models/Interview');
const User = require('../models/User');

const router = express.Router();

const FALLBACK_GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'llama-3.1-8b-instant'
];

let cachedWorkingModel = null;

function parseAiJson(raw, fallbackObj) {
  try {
    const cleaned = String(raw || '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    return JSON.parse(cleaned);
  } catch {
    return fallbackObj;
  }
}

async function discoverGroqChatModel(fetch, apiKey, excludeSet) {
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` }
  });
  if (!res.ok) return null;
  const data = await res.json();
  const candidates = (data.data || [])
    .map((m) => m.id)
    .filter(
      (id) =>
        id &&
        !excludeSet.has(id) &&
        !id.includes('whisper') &&
        !id.includes('guard') &&
        !id.includes('tts') &&
        !id.includes('orpheus')
    );
  return candidates[0] || null;
}

// Helper: Call Groq API with automatic model fallback
async function callClaude(messages, systemPrompt) {
  const fetch = (await import('node-fetch')).default;
  const apiKey = String(process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured on the server.');
  }

  const orderedModels = Array.from(
    new Set(
      [
        process.env.GROQ_MODEL ? String(process.env.GROQ_MODEL).trim() : null,
        cachedWorkingModel,
        ...FALLBACK_GROQ_MODELS
      ].filter(Boolean)
    )
  );

  const tried = new Set();
  let lastErrorText = '';

  const invokeModel = async (modelId) => {
    tried.add(modelId);
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: modelId,
        max_tokens: 1024,
        temperature: 0.8,
        messages: [{ role: 'system', content: systemPrompt }, ...messages]
      })
    });

    if (response.ok) {
      cachedWorkingModel = modelId;
      const data = await response.json();
      return { ok: true, content: data.choices[0].message.content };
    }

    const errText = await response.text();
    lastErrorText = errText;
    const isModelMissing =
      errText.includes('model_not_found') || errText.includes('does not exist');
    return { ok: false, isModelMissing, errText };
  };

  for (const modelId of orderedModels) {
    const result = await invokeModel(modelId);
    if (result.ok) return result.content;
    if (!result.isModelMissing) {
      throw new Error(`Groq API error: ${result.errText}`);
    }
  }

  // Last-resort discovery against /openai/v1/models for this API key
  const discovered = await discoverGroqChatModel(fetch, apiKey, tried);
  if (discovered) {
    const result = await invokeModel(discovered);
    if (result.ok) return result.content;
    throw new Error(`Groq API error: ${result.errText}`);
  }

  throw new Error(`Groq API error: ${lastErrorText}`);
}
const WHISPER_FALLBACK_MODELS = ['whisper-large-v3-turbo', 'whisper-large-v3'];

function getAudioExtension(mimeType = '') {
  const lower = String(mimeType).toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  return 'webm';
}

// POST /api/interviews/transcribe — Transcribe voice answer using Groq Whisper
router.post('/transcribe', protect, async (req, res) => {
  try {
    const apiKey = String(process.env.GROQ_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(500).json({
        success: false,
        message: 'Speech transcription is not configured (missing GROQ_API_KEY).'
      });
    }

    const { audio, mimeType = 'audio/webm' } = req.body || {};
    if (!audio || typeof audio !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'No audio data received.'
      });
    }

    const cleanedBase64 = audio.includes(',') ? audio.split(',').pop() : audio;
    const buffer = Buffer.from(cleanedBase64, 'base64');
    if (!buffer.length || buffer.length < 100) {
      return res.status(400).json({
        success: false,
        message: 'Recording was empty. Please speak and try again.'
      });
    }
    if (buffer.length > 7 * 1024 * 1024) {
      return res.status(413).json({
        success: false,
        message: 'Recording is too large. Please keep each recording under 3 minutes.'
      });
    }

    const ext = getAudioExtension(mimeType);
    const safeMime = String(mimeType).split(';')[0].trim() || 'audio/webm';
    let lastError = 'Transcription failed';

    for (const model of WHISPER_FALLBACK_MODELS) {
      const form = new globalThis.FormData();
      const blob = new globalThis.Blob([buffer], { type: safeMime });
      form.append('file', blob, `answer.${ext}`);
      form.append('model', model);
      form.append('response_format', 'json');

      const response = await globalThis.fetch(
        'https://api.groq.com/openai/v1/audio/transcriptions',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}` },
          body: form
        }
      );

      if (response.ok) {
        const data = await response.json();
        return res.json({
          success: true,
          text: String(data?.text || '').trim(),
          model
        });
      }

      const errText = await response.text();
      lastError = `Whisper (${model}) error ${response.status}: ${errText}`;
      console.warn(lastError);
    }

    return res.status(502).json({
      success: false,
      message: 'Failed to transcribe audio right now. Please try again.'
    });
  } catch (error) {
    console.error('Transcribe error:', error);
    res.status(500).json({
      success: false,
      message: 'Transcription failed: ' + error.message
    });
  }
});

// POST /api/interviews/start — Start a new interview
router.post('/start', protect, async (req, res) => {
  try {
    const { domain, difficulty, totalQuestions = 5, cameraEnabled = false } = req.body;

    if (!domain || !difficulty) {
      return res.status(400).json({ success: false, message: 'Domain and difficulty are required' });
    }

    // Generate first question from AI
    const systemPrompt = `You are a senior technical interviewer specializing in ${domain}. 
Generate unique, dynamic interview questions. Never repeat generic questions.
Always respond with ONLY a raw JSON object (no outer markdown fences) in this exact format:
{"question": "Your question here", "hint": "Optional subtle hint", "expectedTopics": ["topic1", "topic2"]}
When the "question" or "hint" includes a code snippet, ALWAYS format that snippet inside fenced markdown backticks with its language tag and real newlines inside the JSON string, e.g. \`\`\`javascript\\nconst x = 1;\\n\`\`\`. Never write multi-statement code as plain unformatted text.`;

    const previousQuestions = []; // No previous questions yet
    const userMsg = `Generate a ${difficulty} level interview question for ${domain}. 
This is question 1 of ${totalQuestions}. 
Previously asked: ${JSON.stringify(previousQuestions)}
Make it unique, challenging, and thought-provoking. Vary the question type (conceptual, practical, problem-solving, scenario-based).`;

    const claudeResponse = await callClaude(
      [{ role: 'user', content: userMsg }],
      systemPrompt
    );

    const questionData = parseAiJson(claudeResponse, {
      question: claudeResponse,
      hint: '',
      expectedTopics: []
    });

    const interview = await Interview.create({
      user: req.user._id,
      domain,
      difficulty,
      totalQuestions,
      cameraEnabled,
      questions: [{
        question: questionData.question,
        hint: questionData.hint || '',
        userAnswer: '',
        feedback: '',
        score: 0
      }],
      currentQuestion: 0,
      status: 'in-progress'
    });

    res.status(201).json({
      success: true,
      interview: {
        id: interview._id,
        domain,
        difficulty,
        totalQuestions,
        cameraEnabled,
        currentQuestion: 0,
        question: questionData.question,
        hint: questionData.hint,
        questionNumber: 1
      }
    });
  } catch (error) {
    console.error('Start interview error:', error);
    res.status(500).json({ success: false, message: 'Failed to start interview: ' + error.message });
  }
});

// POST /api/interviews/:id/answer — Submit answer and get next question
router.post('/:id/answer', protect, async (req, res) => {
  try {
    const { answer, timeSpent = 0 } = req.body;
    const interview = await Interview.findOne({ _id: req.params.id, user: req.user._id });

    if (!interview) {
      return res.status(404).json({ success: false, message: 'Interview not found' });
    }

    if (interview.status !== 'in-progress') {
      return res.status(400).json({ success: false, message: 'Interview is already completed' });
    }

    const currentIdx = interview.currentQuestion;
    const currentQ = interview.questions[currentIdx];

    // Get feedback from Claude
    const feedbackPrompt = `You are a strict but fair technical interviewer for ${interview.domain} at ${interview.difficulty} level.
Evaluate the candidate's answer and respond ONLY with JSON:
{"score": <0-10>, "feedback": "detailed feedback", "correctAnswer": "brief correct answer summary", "strengths": ["s1"], "improvements": ["i1"]}
No markdown, just JSON.`;

    const feedbackMsg = `Question: ${currentQ.question}
Candidate's Answer: ${answer || '[No answer provided - skipped]'}
Domain: ${interview.domain}, Difficulty: ${interview.difficulty}
Evaluate thoroughly. Score 0 if skipped or completely wrong, 10 if perfect.`;

    const feedbackResponse = await callClaude(
      [{ role: 'user', content: feedbackMsg }],
      feedbackPrompt
    );

    const feedbackData = parseAiJson(feedbackResponse, {
      score: 5,
      feedback: feedbackResponse,
      correctAnswer: '',
      strengths: [],
      improvements: []
    });

    // Update current question
    interview.questions[currentIdx].userAnswer = answer || '';
    interview.questions[currentIdx].feedback = feedbackData.feedback;
    interview.questions[currentIdx].score = feedbackData.score;
    interview.questions[currentIdx].timeSpent = timeSpent;
    interview.questions[currentIdx].skipped = !answer;

    const isLastQuestion = currentIdx + 1 >= interview.totalQuestions;

    if (isLastQuestion) {
      // Generate overall feedback
      const summaryPrompt = `You are a senior technical interviewer. Provide a comprehensive interview summary.
Respond ONLY with JSON: {"overallFeedback": "detailed summary", "strengths": ["s1"], "areasToImprove": ["a1"], "recommendedResources": ["r1"]}`;

      const questionsLog = interview.questions.map((q, i) => 
        `Q${i+1}: ${q.question}\nAnswer: ${q.userAnswer}\nScore: ${q.score}/10`
      ).join('\n\n');

      const summaryResponse = await callClaude(
        [{ role: 'user', content: `Summarize this ${interview.domain} ${interview.difficulty} interview:\n\n${questionsLog}` }],
        summaryPrompt
      );

      const summaryData = parseAiJson(summaryResponse, {
        overallFeedback: summaryResponse,
        strengths: [],
        areasToImprove: [],
        recommendedResources: []
      });

      interview.overallFeedback = summaryData.overallFeedback;
      interview.status = 'completed';
      interview.duration = interview.questions.reduce((sum, q) => sum + (q.timeSpent || 0), 0);
      await interview.save();

      // Update user stats
      const allInterviews = await Interview.find({ user: req.user._id, status: 'completed' });
      const avgScore = allInterviews.reduce((sum, i) => sum + i.overallScore, 0) / allInterviews.length;
      const bestScore = Math.max(...allInterviews.map(i => i.overallScore));

      await User.findByIdAndUpdate(req.user._id, {
        'stats.totalInterviews': allInterviews.length,
        'stats.averageScore': Math.round(avgScore),
        'stats.bestScore': bestScore,
        'stats.totalQuestions': allInterviews.reduce((sum, i) => sum + i.questions.length, 0)
      });

      return res.json({
        success: true,
        completed: true,
        feedback: feedbackData,
        interview: {
          id: interview._id,
          overallScore: interview.overallScore,
          overallFeedback: summaryData.overallFeedback,
          strengths: summaryData.strengths,
          areasToImprove: summaryData.areasToImprove,
          recommendedResources: summaryData.recommendedResources,
          questions: interview.questions,
          duration: interview.duration
        }
      });
    }

    // Generate next question
    const previousQs = interview.questions.map(q => q.question);
    const systemPrompt = `You are a senior technical interviewer specializing in ${interview.domain}.
Generate unique interview questions. Never repeat topics already covered.
Respond ONLY with a raw JSON object (no outer markdown fences): {"question": "question text", "hint": "subtle hint", "expectedTopics": ["t1"]}
When "question" or "hint" includes a code snippet, ALWAYS wrap the code in fenced markdown backticks with its language tag and real newlines inside the JSON string (e.g. \`\`\`javascript\\n...\\n\`\`\`). Never write multi-statement code as plain text.`;

    const nextQMsg = `Generate question ${currentIdx + 2} of ${interview.totalQuestions} for ${interview.domain} at ${interview.difficulty} level.
Previously asked questions: ${JSON.stringify(previousQs)}
Make this question different in type and topic. Vary between: conceptual, coding, debugging, system design, scenario-based.`;

    const nextQResponse = await callClaude(
      [{ role: 'user', content: nextQMsg }],
      systemPrompt
    );

    const nextQData = parseAiJson(nextQResponse, {
      question: nextQResponse,
      hint: '',
      expectedTopics: []
    });

    interview.questions.push({
      question: nextQData.question,
      hint: nextQData.hint || '',
      userAnswer: '',
      feedback: '',
      score: 0
    });
    interview.currentQuestion = currentIdx + 1;
    await interview.save();

    res.json({
      success: true,
      completed: false,
      feedback: feedbackData,
      nextQuestion: {
        question: nextQData.question,
        hint: nextQData.hint,
        questionNumber: currentIdx + 2,
        totalQuestions: interview.totalQuestions
      }
    });
  } catch (error) {
    console.error('Answer error:', error);
    res.status(500).json({ success: false, message: 'Failed to process answer: ' + error.message });
  }
});

function getEvaluatedQuestions(interview) {
  return (interview.questions || []).filter(
    (q) => !q.skipped && (q.score > 0 || (q.userAnswer && q.userAnswer.trim().length > 0))
  );
}

function computeInterviewScore(interview) {
  const evaluated = getEvaluatedQuestions(interview);
  if (evaluated.length === 0) return null;
  const total = evaluated.reduce((sum, q) => sum + (q.score || 0), 0);
  return Math.round((total / (evaluated.length * 10)) * 100);
}

function attachComputedScore(doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const computed = computeInterviewScore(obj);
  if (obj.status !== 'completed' && computed !== null) {
    obj.overallScore = computed;
    obj.hasScore = true;
  } else {
    obj.hasScore = obj.status === 'completed';
  }
  return obj;
}

// GET /api/interviews — Get user's interviews
router.get('/', protect, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const rawInterviews = await Interview.find({ user: req.user._id })
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('-questions.feedback'); // Exclude detailed feedback from list

    const interviews = rawInterviews.map(attachComputedScore);

    const total = await Interview.countDocuments({ user: req.user._id });

    res.json({
      success: true,
      interviews,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch interviews' });
  }
});

// GET /api/interviews/:id — Get interview details
router.get('/:id', protect, async (req, res) => {
  try {
    const doc = await Interview.findOne({ _id: req.params.id, user: req.user._id });
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Interview not found' });
    }
    res.json({ success: true, interview: attachComputedScore(doc) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch interview' });
  }
});

// GET /api/interviews/:id/resume — Resume an in-progress interview session
router.get('/:id/resume', protect, async (req, res) => {
  try {
    const interview = await Interview.findOne({ _id: req.params.id, user: req.user._id });
    if (!interview) {
      return res.status(404).json({ success: false, message: 'Interview not found' });
    }
    if (interview.status !== 'in-progress') {
      return res.status(400).json({
        success: false,
        message: `Interview is already ${interview.status} and cannot be resumed`
      });
    }

    const questions = interview.questions || [];
    if (questions.length === 0) {
      return res.status(400).json({ success: false, message: 'Interview has no active question' });
    }

    const idx = Math.min(Math.max(0, interview.currentQuestion || 0), questions.length - 1);
    const currentQ = questions[idx];

    res.json({
      success: true,
      interview: {
        id: interview._id,
        domain: interview.domain,
        difficulty: interview.difficulty,
        totalQuestions: interview.totalQuestions,
        cameraEnabled: interview.cameraEnabled,
        currentQuestion: idx,
        question: currentQ.question,
        hint: currentQ.hint || '',
        questionNumber: idx + 1
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to resume interview' });
  }
});

// GET /api/interviews/stats/overview — Dashboard stats
router.get('/stats/overview', protect, async (req, res) => {
  try {
    const allInterviews = await Interview.find({ user: req.user._id }).sort({ startedAt: -1 });

    let completedCount = 0;
    let inProgressCount = 0;
    let abandonedCount = 0;
    let totalQuestionsAnswered = 0;
    const scoredSessions = [];
    const domainStats = {};
    const scoreHistory = [];

    allInterviews.forEach((doc) => {
      const iv = doc.toObject();
      if (iv.status === 'completed') completedCount += 1;
      else if (iv.status === 'in-progress') inProgressCount += 1;
      else if (iv.status === 'abandoned') abandonedCount += 1;

      const evaluated = getEvaluatedQuestions(iv);
      totalQuestionsAnswered += evaluated.length;

      const computed = computeInterviewScore(iv);
      const effectiveScore =
        iv.status === 'completed' ? iv.overallScore : computed;

      if (effectiveScore !== null && (iv.status === 'completed' || evaluated.length > 0)) {
        scoredSessions.push({
          score: effectiveScore,
          domain: iv.domain,
          difficulty: iv.difficulty,
          date: iv.completedAt || iv.startedAt
        });

        if (!domainStats[iv.domain]) {
          domainStats[iv.domain] = { count: 0, totalScore: 0, avgScore: 0 };
        }
        domainStats[iv.domain].count += 1;
        domainStats[iv.domain].totalScore += effectiveScore;
        domainStats[iv.domain].avgScore = Math.round(
          domainStats[iv.domain].totalScore / domainStats[iv.domain].count
        );
      }
    });

    // Chronological order for score history chart
    scoredSessions
      .slice()
      .reverse()
      .slice(-20)
      .forEach((s) => scoreHistory.push(s));

    const recentInterviews = allInterviews.slice(0, 5).map((doc) => {
      const obj = attachComputedScore(doc);
      if (obj.questions) {
        obj.questions = obj.questions.map(({ feedback, ...rest }) => rest);
      }
      return obj;
    });

    res.json({
      success: true,
      stats: {
        totalInterviews: allInterviews.length,
        completedCount,
        inProgressCount,
        abandonedCount,
        totalQuestionsAnswered,
        averageScore:
          scoredSessions.length > 0
            ? Math.round(
                scoredSessions.reduce((s, i) => s + i.score, 0) / scoredSessions.length
              )
            : 0,
        bestScore:
          scoredSessions.length > 0
            ? Math.max(...scoredSessions.map((i) => i.score))
            : 0,
        domainStats,
        scoreHistory,
        recentInterviews
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch stats' });
  }
});

// DELETE /api/interviews/:id — Abandon interview
router.delete('/:id', protect, async (req, res) => {
  try {
    const interview = await Interview.findOne({
      _id: req.params.id,
      user: req.user._id,
      status: 'in-progress'
    });
    if (!interview) {
      return res.status(404).json({ success: false, message: 'Interview not found' });
    }

    const partialScore = computeInterviewScore(interview);
    interview.status = 'abandoned';
    if (partialScore !== null) {
      interview.overallScore = partialScore;
    }
    interview.duration = interview.questions.reduce((sum, q) => sum + (q.timeSpent || 0), 0);
    await interview.save();

    res.json({ success: true, message: 'Interview abandoned' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to abandon interview' });
  }
});

module.exports = router;
