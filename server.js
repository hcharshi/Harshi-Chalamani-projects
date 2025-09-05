const express = require("express");
const cors = require("cors");
const bcrypt = require('bcrypt');
const axios = require('axios');
const logger = require('./utils/logger');
const requestLogger = require('./middleware/requestLogger');
const vmProxy = require('./vmProxy');

const app = express();
const PORT = process.env.PORT || 5001;

global.requestCount = 0;
global.errorCount = 0;

app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(requestLogger);

app.use((req, res, next) => {
  global.requestCount++;
  next();
});

try {
  const monitorRoutes = require('./routes/monitorRoutes');
  app.use('/api/monitor', monitorRoutes);
  logger.info('Monitor routes loaded successfully');
} catch (error) {
  logger.error('Monitor routes error', error);
}

try {
  const adminRoutes = require('./routes/adminRoutes');
  app.use('/api/admin', adminRoutes);
  logger.info('Admin routes loaded successfully');
} catch (error) {
  logger.error('Admin routes error', error);
}

try {
  const questionRoutes = require('./routes/questionRoutes');
  app.use('/api/questions', questionRoutes);
  logger.info('Question routes loaded successfully');
} catch (error) {
  logger.error('Question routes error', error);
}

try {
  const quizRoutes = require('./routes/quizRoutes');
  app.use('/api/quiz', quizRoutes);
  logger.info('Quiz routes loaded successfully');
} catch (error) {
  logger.error('Quiz routes error', error);
}

try {
  const leaderboardRoutes = require('./routes/leaderboardRoutes');
  app.use('/api/leaderboard', leaderboardRoutes);
  logger.info('Leaderboard routes loaded successfully');
} catch (error) {
  logger.error('Leaderboard routes error', error);
}

let users = [];
let questions = [];
let scores = [
  {
    username: "Alice",
    score: 950,
    category: "Science",
    timestamp: new Date().toISOString(),
    quizId: "quiz-1"
  },
  {
    username: "Bob",
    score: 880,
    category: "History",
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    quizId: "quiz-2"
  },
  {
    username: "Charlie",
    score: 920,
    category: "General Knowledge",
    timestamp: new Date().toISOString(),
    quizId: "quiz-3"
  },
  {
    username: "David",
    score: 850,
    category: "Sports",
    timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    quizId: "quiz-4"
  },
  {
    username: "Eve",
    score: 970,
    category: "Science",
    timestamp: new Date().toISOString(),
    quizId: "quiz-5"
  }
];

const sendToVMWithReply = async (vm, payload) => {
  logger.info(`Mock VM call to ${vm}`, { payloadType: payload.type });

  switch (payload.type) {
    case 'register':
      users.push({ username: payload.username, email: payload.email, password: payload.password });
      return { success: true };
    case 'login':
      const user = users.find(u => u.email === payload.email);
      return user ? { success: true, token: 'mock-token-123' } : { success: false, error: 'User not found' };
    case 'createQuestion':
      const newQuestion = { id: questions.length + 1, ...payload };
      questions.push(newQuestion);
      return { success: true, questionId: newQuestion.id };
    case 'submitScore':
      scores.push({ username: payload.username, score: payload.score, category: payload.category, timestamp: payload.timestamp });
      return { success: true, rank: scores.length };
    case 'getLeaderboard':
      return { success: true, data: scores.sort((a, b) => b.score - a.score).slice(0, 10) };
    default:
      return { success: false, error: 'Unknown operation' };
  }
};

app.get('/', (req, res) => {
  res.json({ message: 'Server is running!' });
});

app.post('/api/register', async (req, res) => {
  const { username, email, password } = req.body;
  try {
    logger.info('Registration attempt', { username, email });
    const hashPass = await bcrypt.hash(password, 10);
    const response = await sendToVMWithReply('dbvm', {
      type: 'register',
      username,
      email,
      password: hashPass
    });
    if (response.success) {
      logger.info('Registration successful', { username });
      res.json({ message: `Registration successful for ${username}` });
    } else {
      logger.error('Registration failed', { username, error: response.error });
      res.status(400).json({ error: response.error || 'Registration failed' });
    }
  } catch (error) {
    logger.error('Registration error', error);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    logger.info('Login attempt', { email });
    const response = await sendToVMWithReply('dbvm', { type: 'login', email, password });
    if (response.success) {
      logger.info('Login successful', { email });
      res.json({ message: 'Login successful', token: response.token });
    } else {
      logger.error('Login failed', { email });
      res.status(401).json({ error: response.error || "Login failed" });
    }
  } catch (err) {
    logger.error('Login error', err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post('/api/profile/update', async (req, res) => {
  const { username, email, bio } = req.body;
  try {
    logger.info('Profile update attempt', { username });
    const response = await sendToVMWithReply('dbvm', {
      type: 'updateProfile',
      username,
      email,
      bio
    });
    if (response.success) {
      logger.info('Profile updated successfully', { username });
      res.json({ message: 'Profile updated successfully' });
    } else {
      res.status(400).json({ error: response.error || 'Profile update failed' });
    }
  } catch (err) {
    logger.error('Profile update error', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/questions/create', async (req, res) => {
  const { category, text, answerOptions, correctAnswer, questionType, difficulty, author } = req.body;
  
  try {
    logger.info('Question creation attempt', { category, author });
    
    if (!category || !text || !correctAnswer || !questionType || !difficulty || !author) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const payload = {
      type: 'createQuestion',
      category,
      text,
      answerOptions,
      correctAnswer,
      questionType,
      difficulty,
      author,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    
    const response = await sendToVMWithReply('dbvm', payload);
    
    if (response.success) {
      logger.info('Question created successfully', { questionId: response.questionId });
      res.json({ 
        message: 'Question created successfully and is pending approval',
        questionId: response.questionId 
      });
    } else {
      res.status(400).json({ error: response.error || 'Failed to create question' });
    }
  } catch (error) {
    logger.error('Create question error', error);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post('/api/questions/create-manual', async (req, res) => {
  const { category, text, answerOptions, correctAnswer, questionType, difficulty } = req.body;

  if (!category || !text || !answerOptions || !correctAnswer || !questionType || !difficulty) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const newQuestion = {
    id: questions.length + 1,
    category,
    text,
    question: text,
    answerOptions,
    options: answerOptions,
    correctAnswer,
    answer: correctAnswer,
    questionType,
    difficulty,
    author: 'Admin',
    status: 'approved',
    createdAt: new Date().toISOString(),
    createdBy: 'Admin'
  };

  questions.push(newQuestion);
  logger.info('Manual question created', { questionId: newQuestion.id, category });

  res.json({
    message: 'Question manually created and auto-approved',
    questionId: newQuestion.id
  });
});

app.post('/api/questions/create-bulk', async (req, res) => {
  const { questions: bulkQuestions } = req.body;

  try {
    if (!Array.isArray(bulkQuestions)) {
      return res.status(400).json({ error: 'Questions must be an array' });
    }

    let created = 0;
    const errors = [];

    bulkQuestions.forEach((q, index) => {
      if (!q.category || !q.text || !q.correctAnswer || !q.questionType || !q.difficulty) {
        errors.push(`Question ${index + 1}: Missing required fields`);
        return;
      }

      const newQuestion = {
        id: questions.length + created + 1,
        category: q.category,
        text: q.text,
        question: q.text,
        answerOptions: q.answerOptions,
        options: q.answerOptions,
        correctAnswer: q.correctAnswer,
        answer: q.correctAnswer,
        questionType: q.questionType,
        difficulty: q.difficulty,
        author: 'Admin',
        status: 'approved',
        createdAt: new Date().toISOString(),
        createdBy: 'Admin'
      };

      questions.push(newQuestion);
      created++;
    });

    logger.info('Bulk questions created', { count: created });

    res.json({
      message: `Bulk import completed`,
      created,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    logger.error('Bulk create error', error);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.put('/api/questions/update/:id', async (req, res) => {
  const { id } = req.params;
  const updateData = req.body;

  try {
    const questionIndex = questions.findIndex(q => q.id === parseInt(id));
    if (questionIndex !== -1) {
      questions[questionIndex] = {
        ...questions[questionIndex],
        ...updateData,
        id: questions[questionIndex].id
      };
      logger.info('Question updated', { questionId: id });
      res.json({ message: 'Question updated successfully' });
    } else {
      res.status(404).json({ error: 'Question not found' });
    }
  } catch (error) {
    logger.error('Update question error', error);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/questions", (req, res) => {
  const sampleQuestions = [
    {
      id: 1,
      category: "General Knowledge",
      question: "What is the capital of France?",
      options: ["Paris", "Madrid", "Rome", "Berlin"],
      answer: "Paris",
      difficulty: "easy"
    },
    {
      id: 2,
      category: "Science",
      question: "What is H2O?",
      options: ["Hydrogen", "Water", "Oxygen", "Carbon"],
      answer: "Water",
      difficulty: "easy"
    }
  ];

  const allQuestions = [...sampleQuestions, ...questions.map(q => ({
    id: q.id,
    category: q.category,
    question: q.text,
    options: q.answerOptions,
    answer: q.correctAnswer,
    difficulty: q.difficulty
  }))];

  logger.info('Questions fetched', { count: allQuestions.length });
  res.json(allQuestions);
});

app.post('/api/participate', async (req, res) => {
  const { name, score, quizId, category } = req.body;

  try {
    logger.info('Participation recorded', { name, score, category });
    const response = await axios.post('http://localhost:5002/api/leaderboard/submit', {
      username: name,
      score: parseInt(score),
      category: category || 'General',
      quizId: quizId || `quiz-${Date.now()}`
    });

    res.json({
      message: "Participation recorded successfully!",
      ...response.data
    });
  } catch (error) {
    logger.error('Participation error', error);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get('/debug/data', (req, res) => {
  logger.info('Debug data accessed');
  res.json({
    users: users.length,
    questions: questions.length,
    scores: scores.length,
    data: { users, questions, scores }
  });
});

app.use((err, req, res, next) => {
  global.errorCount++;
  logger.error('Unhandled error', err, { path: req.path, method: req.method });
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, async () => {
  logger.info(`Server started on port ${PORT}`);
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('CORS enabled for http://localhost:3000');
  console.log('Running in development mode with mock data');
  
  const vmConnected = await vmProxy.connect();
  if (vmConnected) {
    logger.info('VM communication established');
    console.log('VM communication established');
  } else {
    logger.info('VM communication failed - running in direct mode');
    console.log('VM communication failed - running in direct mode');
  }
});