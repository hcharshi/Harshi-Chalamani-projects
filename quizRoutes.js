// backend/routes/quizRoutes.js
const express = require('express');
const router = express.Router();
const axios = require('axios');

// Simple in-memory storage for quiz sessions
const sessions = new Map();

// Generate simple ID
function generateId() {
  return Math.random().toString(36).substring(2, 15);
}

// Get questions directly from admin API
async function getQuestions(category, numberOfQuestions) {
  try {
    console.log(`Attempting to fetch cached questions...`);
    
    // Fetch ALL cached questions (or a large number)
    const response = await axios.get(`http://localhost:5002/api/admin/trivia/questions?limit=1000`);
    
    console.log(`API response status: ${response.status}`);
    console.log(`Questions received: ${response.data.questions ? response.data.questions.length : 0}`);
    
    if (response.data.questions && response.data.questions.length > 0) {
      console.log(`Using ${response.data.questions.length} cached OpenTDB questions`);
      
      let availableQuestions = response.data.questions;
      
      // Filter by category if specified
      if (category && category !== 'random' && category !== '') {
        availableQuestions = availableQuestions.filter(q => 
          q.category.toLowerCase().includes(category.toLowerCase())
        );
        console.log(`After category filter: ${availableQuestions.length} questions`);
      }
      
      // Check if we have enough questions
      if (availableQuestions.length < numberOfQuestions) {
        console.log(`Warning: Only ${availableQuestions.length} questions available, requested ${numberOfQuestions}`);
      }
      
      // Shuffle and limit to requested number
      const shuffled = availableQuestions.sort(() => Math.random() - 0.5);
      const selected = shuffled.slice(0, Math.min(numberOfQuestions, availableQuestions.length));
      
      console.log(`Returning ${selected.length} questions for the quiz`);
      
      // Format for quiz use
      return selected.map((q, index) => ({
        text: q.text || q.question,
        options: q.options || q.answerOptions,
        correctAnswer: q.correctAnswer || q.answer,
        category: q.category,
        difficulty: q.difficulty,
        index: index + 1
      }));
    }
  } catch (error) {
    console.log('Error fetching cached questions:', error.message);
    console.log('Full error:', error.response?.data || error);
  }
  
  // Fallback to demo questions if no cached questions
  console.log('No cached questions available, using demo questions');
  return Array(numberOfQuestions).fill(null).map((_, i) => ({
    text: `Demo Question ${i + 1}: What is the answer?`,
    options: ['Option A', 'Option B', 'Option C', 'Option D'],
    correctAnswer: 'Option A',
    category: category || 'General Knowledge',
    difficulty: 'medium',
    index: i + 1
  }));
}

// Start quiz
router.post('/start', async (req, res) => {
  const { username, category, numberOfQuestions, timePerQuestion } = req.body;
  
  const sessionId = generateId();
  
  // Await the async getQuestions function
  const questions = await getQuestions(category, numberOfQuestions || 10);
  
  if (questions.length === 0) {
    return res.status(400).json({ 
      error: 'No questions available. Please refresh questions from the Admin panel first.' 
    });
  }
  
  const session = {
    id: sessionId,
    host: username,
    participants: [username],
    category: category || 'random',
    numberOfQuestions: questions.length,
    timePerQuestion: timePerQuestion || 30,
    status: 'waiting',
    createdAt: new Date(),
    questions: questions,
    currentQuestionIndex: -1,
    scores: { [username]: 0 },
    answers: { [username]: [] }
  };
  
  sessions.set(sessionId, session);
  
  // Auto-start after 60 seconds
  setTimeout(() => {
    const session = sessions.get(sessionId);
    if (session && session.status === 'waiting') {
      session.status = 'active';
      session.currentQuestionIndex = 0;
    }
  }, 60000);
  
  console.log(`Quiz created with ${questions.length} questions from ${category || 'all categories'}`);
  
  res.json({
    success: true,
    sessionId,
    session: {
      id: sessionId,
      host: session.host,
      participants: session.participants,
      category: session.category,
      numberOfQuestions: session.numberOfQuestions,
      status: session.status
    }
  });
});

// Join quiz
router.post('/join', (req, res) => {
  const { sessionId, username } = req.body;
  
  const session = sessions.get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  if (session.status !== 'waiting') {
    return res.status(400).json({ error: 'Quiz has already started' });
  }
  
  if (!session.participants.includes(username)) {
    session.participants.push(username);
    session.scores[username] = 0;
    session.answers[username] = [];
  }
  
  res.json({
    success: true,
    session: {
      id: sessionId,
      host: session.host,
      participants: session.participants,
      category: session.category,
      numberOfQuestions: session.numberOfQuestions,
      status: session.status
    }
  });
});

// Start quiz manually
router.post('/:sessionId/start', (req, res) => {
  const { sessionId } = req.params;
  
  const session = sessions.get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  if (session.status !== 'waiting') {
    return res.status(400).json({ error: 'Quiz already started' });
  }
  
  // Start the quiz
  session.status = 'active';
  session.currentQuestionIndex = 0;
  
  const currentQuestion = session.questions[0];
  
  res.json({
    success: true,
    message: 'Quiz started',
    firstQuestion: {
      index: 1,
      total: session.numberOfQuestions,
      text: currentQuestion.text,
      options: currentQuestion.options,
      timeLimit: session.timePerQuestion,
      category: currentQuestion.category,
      difficulty: currentQuestion.difficulty
    }
  });
});

// Get quiz status
router.get('/:sessionId/status', (req, res) => {
  const { sessionId } = req.params;
  const { username } = req.query;
  
  const session = sessions.get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  const response = {
    success: true,
    session: {
      id: sessionId,
      host: session.host,
      participants: session.participants,
      category: session.category,
      numberOfQuestions: session.numberOfQuestions,
      status: session.status,
      currentQuestionIndex: session.currentQuestionIndex
    },
    userScore: session.scores[username] || 0
  };
  
  if (session.status === 'active' && session.currentQuestionIndex >= 0 && session.currentQuestionIndex < session.questions.length) {
    const currentQ = session.questions[session.currentQuestionIndex];
    response.currentQuestion = {
      index: session.currentQuestionIndex + 1,
      total: session.numberOfQuestions,
      text: currentQ.text,
      options: currentQ.options,
      timeLimit: session.timePerQuestion,
      category: currentQ.category,
      difficulty: currentQ.difficulty
    };
  }
  
  if (session.status === 'completed') {
    // Calculate final scores
    response.finalScores = Object.entries(session.scores)
      .map(([user, score]) => ({ username: user, score }))
      .sort((a, b) => b.score - a.score);
  }
  
  res.json(response);
});

// Submit answer
router.post('/:sessionId/answer', (req, res) => {
  const { sessionId } = req.params;
  const { username, answer } = req.body;
  
  const session = sessions.get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  if (session.status !== 'active') {
    return res.status(400).json({ error: 'Quiz not active' });
  }
  
  const currentQuestion = session.questions[session.currentQuestionIndex];
  if (!currentQuestion) {
    return res.status(400).json({ error: 'No current question' });
  }
  
  // Check if user already answered this question
  if (session.answers[username] && session.answers[username][session.currentQuestionIndex]) {
    return res.status(400).json({ error: 'Already answered this question' });
  }
  
  // Record answer
  const isCorrect = answer === currentQuestion.correctAnswer;
  
  if (!session.answers[username]) {
    session.answers[username] = [];
  }
  session.answers[username][session.currentQuestionIndex] = {
    answer,
    isCorrect,
    timestamp: new Date()
  };
  
  // Award points for correct answer
  if (isCorrect) {
    session.scores[username] = (session.scores[username] || 0) + 10;
  }
  
  // Check if all participants have answered
  const allAnswered = session.participants.every(participant => 
    session.answers[participant] && session.answers[participant][session.currentQuestionIndex]
  );
  
  // Move to next question after 2 seconds or if everyone answered
  if (allAnswered) {
    setTimeout(() => {
      if (session.currentQuestionIndex < session.numberOfQuestions - 1) {
        session.currentQuestionIndex++;
      } else {
        // Quiz completed - submit scores to leaderboard
        session.status = 'completed';
        submitQuizScores(session);
      }
    }, 2000);
  } else {
    // Set timeout for this question if not already set
    if (!session.questionTimer) {
      session.questionTimer = setTimeout(() => {
        if (session.currentQuestionIndex < session.numberOfQuestions - 1) {
          session.currentQuestionIndex++;
        } else {
          // Quiz completed - submit scores to leaderboard
          session.status = 'completed';
          submitQuizScores(session);
        }
        session.questionTimer = null;
      }, session.timePerQuestion * 1000);
    }
  }
  
  res.json({
    success: true,
    isCorrect: isCorrect,
    correctAnswer: currentQuestion.correctAnswer,
    currentScore: session.scores[username]
  });
});

// Function to submit scores to leaderboard
async function submitQuizScores(session) {
  console.log('Submitting quiz scores to leaderboard...');
  
  for (const [username, score] of Object.entries(session.scores)) {
    try {
      // Submit to internal leaderboard API
      await axios.post('http://localhost:5002/api/leaderboard/submit', {
        username,
        score,
        category: session.category === 'random' ? 'Mixed' : session.category,
        quizId: session.id,
        questionsAnswered: session.answers[username] ? session.answers[username].length : 0,
        correctAnswers: session.answers[username] ? 
          session.answers[username].filter(a => a && a.isCorrect).length : 0
      });
      
      console.log(`Score submitted for ${username}: ${score} points`);
    } catch (error) {
      console.error(`Error submitting score for ${username}:`, error.message);
    }
  }
}

// Get active sessions (for testing)
router.get('/active', (req, res) => {
  const activeSessions = Array.from(sessions.values()).map(s => ({
    id: s.id,
    host: s.host,
    participants: s.participants.length,
    status: s.status,
    category: s.category,
    numberOfQuestions: s.numberOfQuestions,
    questionsAvailable: s.questions.length
  }));
  
  res.json({ sessions: activeSessions });
});

// Export for use in other modules
module.exports = router;