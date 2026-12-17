// Frozen static lists for landing-page sections (prevents unnecessary allocations/re-renders)

export const STATS_DATA = Object.freeze([
  { id: 'domains', target: 20, suffix: '+', label: 'Tech Domains', tone: 'clay' },
  { id: 'levels', target: 4, suffix: '', label: 'Difficulty Levels', tone: 'moss' },
  { id: 'questions', display: '∞', label: 'Unique Questions', tone: 'ochre' },
  { id: 'feedback', display: 'AI', label: 'Real-time Feedback', tone: 'dusk' }
]);

export const FEATURES_DATA = Object.freeze([
  {
    id: 'dynamic-questions',
    title: 'Dynamic AI Questions',
    description:
      'Claude AI generates unique, never-repeated questions tailored to your domain and difficulty level every session.',
    tag: 'Adaptive Prompts',
    tone: 'clay'
  },
  {
    id: 'instant-feedback',
    title: 'Instant Feedback',
    description:
      'Receive structured evaluations on every answer with clear strengths, blind spots, and model explanations.',
    tag: 'Real-Time Rubric',
    tone: 'moss'
  },
  {
    id: 'camera-practice',
    title: 'Camera Practice',
    description:
      'Enable local webcam simulation via WebRTC to practice composure, pacing, and eye contact under interview conditions.',
    tag: 'Local WebRTC',
    tone: 'ochre'
  },
  {
    id: 'performance-analytics',
    title: 'Performance Analytics',
    description:
      'Track score progression across sessions, compare domain mastery, and spot areas ready for deeper review.',
    tag: 'Progress Tracking',
    tone: 'dusk'
  }
]);

export const TECH_DOMAINS = Object.freeze([
  { name: 'JavaScript', track: 'Frontend & Core' },
  { name: 'Python', track: 'Backend & Scripting' },
  { name: 'Java', track: 'Enterprise & JVM' },
  { name: 'C++', track: 'Systems & Performance' },
  { name: 'React', track: 'UI Architecture' },
  { name: 'Node.js', track: 'Server Runtime' },
  { name: 'Data Structures', track: 'CS Fundamentals' },
  { name: 'Algorithms', track: 'Problem Solving' },
  { name: 'System Design', track: 'Distributed Scale' },
  { name: 'Database', track: 'Storage & Modeling' },
  { name: 'Machine Learning', track: 'AI & Modeling' },
  { name: 'DevOps', track: 'CI/CD & Infra' },
  { name: 'Cybersecurity', track: 'AppSec & Defense' },
  { name: 'PHP', track: 'Web Backend' },
  { name: 'TypeScript', track: 'Typed JS' },
  { name: 'Vue.js', track: 'Reactive UI' },
  { name: 'Angular', track: 'Web Platform' },
  { name: 'MongoDB', track: 'Document Store' },
  { name: 'SQL', track: 'Relational Queries' },
  { name: 'AWS', track: 'Cloud Architecture' },
  { name: 'Docker', track: 'Containers' }
]);
