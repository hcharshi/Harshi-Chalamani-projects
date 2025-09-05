// backend/services/quizSessionService.js
const { v4: uuidv4 } = require('uuid');
const { sendToVMWithReply } = require('../messageClient');

class QuizSessionService {
  constructor() {
    // In production, this would be stored in Redis or database
    this.activeSessions = new Map();
    this.sessionTimers = new Map();
  }

  async createQuizSession(hostUsername, options = {}) {
    const sessionId = uuidv4();
    const now = new Date();
    
    const session = {
      id: sessionId,
      host: hostUsername,
      participants: [hostUsername],
      category: options.category || 'random',
      numberOfQuestions: options.numberOfQuestions || 10,
      timePerQuestion: options.timePerQuestion || 30,
      status: 'waiting', // waiting, active, completed
      createdAt: now.toISOString(),
      startTime: null,
      endTime: null,
      questions: [],
      scores: {},
      currentQuestionIndex: -1,
      joinDeadline: new Date(now.getTime() + 60000).toISOString() // 60 seconds
    };

    // Initialize host score
    session.scores[hostUsername] = {
      score: 0,
      answers: [],
      joinedAt: now.toISOString()
    };

    this.activeSessions.set(sessionId, session);

    // Set auto-start timer for 60 seconds
    const timer = setTimeout(() => {
      this.startQuiz(sessionId, true);
    }, 60000);
    
    this.sessionTimers.set(sessionId, timer);

    // Send to database VM via message queue
    await sendToVMWithReply('dbvm', {
      type: 'createQuizSession',
      session
    });

    return {
      success: true,
      sessionId,
      session
    };
  }

  async joinQuizSession(sessionId, username) {
    const session = this.activeSessions.get(sessionId);
    
    if (!session) {
      return { success: false, error: 'Session not found' };
    }

    if (session.status !== 'waiting') {
      return { success: false, error: 'Quiz has already started' };
    }

    if (new Date() > new Date(session.joinDeadline)) {
      return { success: false, error: 'Join period has expired' };
    }

    if (session.participants.includes(username)) {
      return { success: false, error: 'Already joined this quiz' };
    }

    // Add participant
    session.participants.push(username);
    session.scores[username] = {
      score: 0,
      answers: [],
      joinedAt: new Date().toISOString()
    };

    // Update in database
    await sendToVMWithReply('dbvm', {
      type: 'updateQuizSession',
      sessionId,
      updates: {
        participants: session.participants,
        scores: session.scores
      }
    });

    return {
      success: true,
      session: this.getSessionInfo(session)
    };
  }

  async startQuiz(sessionId, autoStart = false) {
    const session = this.activeSessions.get(sessionId);
    
    if (!session) {
      return { success: false, error: 'Session not found' };
    }

    if (session.status !== 'waiting') {
      return { success: false, error: 'Quiz has already started' };
    }

    // Clear the auto-start timer
    const timer = this.sessionTimers.get(sessionId);
    if (timer) {
      clearTimeout(timer);
      this.sessionTimers.delete(sessionId);
    }

    // Fetch questions from database
    const questionsResponse = await sendToVMWithReply('dbvm', {
      type: 'getQuizQuestions',
      category: session.category,
      count: session.numberOfQuestions
    });

    if (!questionsResponse.success) {
      return { success: false, error: 'Failed to fetch questions' };
    }

    // Update session
    session.status = 'active';
    session.startTime = new Date().toISOString();
    session.questions = questionsResponse.questions;
    session.currentQuestionIndex = 0;

    // Update in database
    await sendToVMWithReply('dbvm', {
      type: 'updateQuizSession',
      sessionId,
      updates: {
        status: session.status,
        startTime: session.startTime,
        questions: session.questions.map(q => q.id) // Store only question IDs
      }
    });

    // Start question timer
    this.startQuestionTimer(sessionId);

    return {
      success: true,
      message: autoStart ? 'Quiz auto-started after 60 seconds' : 'Quiz started by host',
      firstQuestion: this.getCurrentQuestion(session)
    };
  }

  async submitAnswer(sessionId, username, answer) {
    const session = this.activeSessions.get(sessionId);
    
    if (!session || session.status !== 'active') {
      return { success: false, error: 'Invalid session or quiz not active' };
    }

    const currentQuestion = session.questions[session.currentQuestionIndex];
    if (!currentQuestion) {
      return { success: false, error: 'No current question' };
    }

    const userScore = session.scores[username];
    if (!userScore) {
      return { success: false, error: 'User not in this quiz' };
    }

    // Check if already answered this question
    if (userScore.answers[session.currentQuestionIndex]) {
      return { success: false, error: 'Already answered this question' };
    }

    // Record answer
    const isCorrect = answer === currentQuestion.correctAnswer;
    userScore.answers[session.currentQuestionIndex] = {
      answer,
      isCorrect,
      timestamp: new Date().toISOString()
    };

    if (isCorrect) {
      userScore.score += 10; // Points per correct answer
    }

    // Check if all participants have answered
    const allAnswered = session.participants.every(participant => 
      session.scores[participant].answers[session.currentQuestionIndex]
    );

    if (allAnswered) {
      // Move to next question immediately
      this.moveToNextQuestion(sessionId);
    }

    return {
      success: true,
      isCorrect,
      correctAnswer: currentQuestion.correctAnswer,
      currentScore: userScore.score
    };
  }

  startQuestionTimer(sessionId) {
    const session = this.activeSessions.get(sessionId);
    if (!session) return;

    const timer = setTimeout(() => {
      this.moveToNextQuestion(sessionId);
    }, session.timePerQuestion * 1000);

    this.sessionTimers.set(`${sessionId}-question`, timer);
  }

  async moveToNextQuestion(sessionId) {
    const session = this.activeSessions.get(sessionId);
    if (!session) return;

    // Clear current question timer
    const timer = this.sessionTimers.get(`${sessionId}-question`);
    if (timer) {
      clearTimeout(timer);
      this.sessionTimers.delete(`${sessionId}-question`);
    }

    session.currentQuestionIndex++;

    if (session.currentQuestionIndex >= session.questions.length) {
      // Quiz completed
      await this.endQuiz(sessionId);
    } else {
      // Start timer for next question
      this.startQuestionTimer(sessionId);
      
      // Notify participants (in real implementation, use WebSockets)
      // For now, they'll need to poll for updates
    }
  }

  async endQuiz(sessionId) {
    const session = this.activeSessions.get(sessionId);
    if (!session) return;

    session.status = 'completed';
    session.endTime = new Date().toISOString();

    // Calculate final scores and rankings
    const finalScores = Object.entries(session.scores)
      .map(([username, data]) => ({
        username,
        score: data.score,
        correctAnswers: data.answers.filter(a => a?.isCorrect).length,
        totalAnswered: data.answers.filter(a => a).length
      }))
      .sort((a, b) => b.score - a.score);

    // Save to database
    await sendToVMWithReply('dbvm', {
      type: 'completeQuizSession',
      sessionId,
      finalScores,
      session
    });

    // Submit scores to leaderboard
    for (const scoreData of finalScores) {
      await sendToVMWithReply('dbvm', {
        type: 'submitScore',
        username: scoreData.username,
        score: scoreData.score,
        quizId: sessionId,
        category: session.category,
        timestamp: session.endTime
      });
    }

    // Clean up
    this.activeSessions.delete(sessionId);

    return {
      success: true,
      finalScores
    };
  }

  getSessionInfo(session) {
    // Return safe session info (no answers)
    return {
      id: session.id,
      host: session.host,
      participants: session.participants,
      category: session.category,
      numberOfQuestions: session.numberOfQuestions,
      status: session.status,
      currentQuestionIndex: session.currentQuestionIndex,
      timeRemaining: session.status === 'waiting' 
        ? Math.max(0, new Date(session.joinDeadline) - new Date())
        : null
    };
  }

  getCurrentQuestion(session) {
    if (session.status !== 'active' || session.currentQuestionIndex < 0) {
      return null;
    }

    const question = session.questions[session.currentQuestionIndex];
    // Return question without correct answer
    return {
      index: session.currentQuestionIndex + 1,
      total: session.questions.length,
      category: question.category,
      difficulty: question.difficulty,
      text: question.text || question.question,
      options: question.answerOptions || question.options,
      timeLimit: session.timePerQuestion
    };
  }

  async getQuizStatus(sessionId, username) {
    const session = this.activeSessions.get(sessionId);
    
    if (!session) {
      return { success: false, error: 'Session not found' };
    }

    const response = {
      success: true,
      session: this.getSessionInfo(session),
      userScore: session.scores[username] ? session.scores[username].score : null
    };

    if (session.status === 'active') {
      response.currentQuestion = this.getCurrentQuestion(session);
      response.hasAnswered = !!(session.scores[username]?.answers[session.currentQuestionIndex]);
    } else if (session.status === 'completed') {
      response.finalScores = Object.entries(session.scores)
        .map(([user, data]) => ({
          username: user,
          score: data.score
        }))
        .sort((a, b) => b.score - a.score);
    }

    return response;
  }
}

module.exports = new QuizSessionService();