const express = require('express');
const router = express.Router();
const logger = require('../utils/logger');
const vmProxy = require('../vmProxy');

let submittedQuestions = [];
let questionIdCounter = 1;

router.post('/submit', async (req, res) => {
  const { 
    category, 
    text, 
    answerOptions, 
    correctAnswer, 
    questionType, 
    difficulty, 
    author 
  } = req.body;

  if (!category || !text || !correctAnswer || !questionType || !difficulty || !author) {
    logger.error('Question submission failed - missing fields', { author, category });
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    if (vmProxy.channel) {
      await vmProxy.sendToVM('SUBMIT_QUESTION', {
        category,
        text,
        answerOptions,
        correctAnswer,
        questionType,
        difficulty,
        author
      });
      
      logger.info('Question forwarded to VM for processing');
    }
  } catch (error) {
    logger.error('VM forwarding failed, processing locally', error);
  }

  const newQuestion = {
    id: questionIdCounter++,
    category,
    text,
    question: text,
    answerOptions,
    options: answerOptions,
    correctAnswer,
    answer: correctAnswer,
    questionType,
    difficulty,
    author,
    status: 'pending',
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
    reviewNotes: null,
    source: 'user-submitted'
  };

  submittedQuestions.push(newQuestion);

  logger.info('Question submitted', { 
    questionId: newQuestion.id, 
    author, 
    category,
    difficulty 
  });

  res.json({
    success: true,
    message: 'Question submitted successfully and is pending review',
    questionId: newQuestion.id
  });
});

router.get('/submitted', async (req, res) => {
  const { 
    category, 
    author, 
    status = 'all',
    sortBy = 'date',
    limit = 100
  } = req.query;

  logger.info('Fetching submitted questions', { category, author, status, limit });

  try {
    if (vmProxy.channel) {
      await vmProxy.sendToVM('GET_SUBMITTED_QUESTIONS', {
        category, author, status, sortBy, limit
      });
    }
  } catch (error) {
    logger.error('VM forwarding failed for get submitted', error);
  }

  let questions = [...submittedQuestions];

  if (category) {
    questions = questions.filter(q => q.category === category);
  }

  if (author) {
    questions = questions.filter(q => 
      q.author.toLowerCase().includes(author.toLowerCase())
    );
  }

  if (status !== 'all') {
    questions = questions.filter(q => q.status === status);
  }

  switch (sortBy) {
    case 'date':
      questions.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
      break;
    case 'category':
      questions.sort((a, b) => a.category.localeCompare(b.category));
      break;
    case 'author':
      questions.sort((a, b) => a.author.localeCompare(b.author));
      break;
    default:
      break;
  }

  questions = questions.slice(0, parseInt(limit));

  res.json({
    questions,
    total: submittedQuestions.length,
    filtered: questions.length
  });
});

router.get('/pending', async (req, res) => {
  const { limit = 10, offset = 0 } = req.query;
  
  logger.info('Fetching pending questions for review', { limit, offset });
  
  try {
    if (vmProxy.channel) {
      await vmProxy.sendToVM('GET_PENDING_QUESTIONS', { limit, offset });
    }
  } catch (error) {
    logger.error('VM forwarding failed for pending questions', error);
  }

  const pendingQuestions = submittedQuestions
    .filter(q => q.status === 'pending')
    .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
  
  const paginatedQuestions = pendingQuestions.slice(
    parseInt(offset), 
    parseInt(offset) + parseInt(limit)
  );

  res.json({
    questions: paginatedQuestions,
    total: pendingQuestions.length,
    hasMore: pendingQuestions.length > parseInt(offset) + parseInt(limit)
  });
});

router.put('/review/:id', async (req, res) => {
  const { id } = req.params;
  const { status, reviewNotes, reviewedBy = 'Manager' } = req.body;

  if (!['approved', 'rejected'].includes(status)) {
    logger.error('Invalid review status', { id, status });
    return res.status(400).json({ error: 'Invalid status. Must be approved or rejected.' });
  }

  try {
    if (vmProxy.channel) {
      await vmProxy.sendToVM('REVIEW_QUESTION', {
        id, status, reviewNotes, reviewedBy
      });
    }
  } catch (error) {
    logger.error('VM forwarding failed for review', error);
  }

  const questionIndex = submittedQuestions.findIndex(q => q.id === parseInt(id));
  
  if (questionIndex === -1) {
    logger.error('Question not found for review', { id });
    return res.status(404).json({ error: 'Question not found' });
  }

  submittedQuestions[questionIndex] = {
    ...submittedQuestions[questionIndex],
    status,
    reviewedAt: new Date().toISOString(),
    reviewedBy,
    reviewNotes: reviewNotes || null
  };

  const question = submittedQuestions[questionIndex];

  logger.info(`Question ${status}`, { 
    questionId: id, 
    reviewedBy, 
    status,
    category: question.category,
    author: question.author
  });

  if (status === 'approved') {
    logger.monitor('question_approved', { 
      questionId: id, 
      category: question.category 
    });
  }

  res.json({
    success: true,
    message: `Question ${status}`,
    question
  });
});

router.get('/stats', (req, res) => {
  const stats = {
    total: submittedQuestions.length,
    pending: submittedQuestions.filter(q => q.status === 'pending').length,
    approved: submittedQuestions.filter(q => q.status === 'approved').length,
    rejected: submittedQuestions.filter(q => q.status === 'rejected').length,
    byCategory: {},
    topContributors: {}
  };

  submittedQuestions.forEach(q => {
    stats.byCategory[q.category] = (stats.byCategory[q.category] || 0) + 1;
    stats.topContributors[q.author] = (stats.topContributors[q.author] || 0) + 1;
  });

  stats.topContributors = Object.entries(stats.topContributors)
    .map(([author, count]) => ({ author, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  logger.info('Question statistics accessed', stats);

  res.json(stats);
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  
  try {
    if (vmProxy.channel) {
      await vmProxy.sendToVM('DELETE_QUESTION', { id });
    }
  } catch (error) {
    logger.error('VM forwarding failed for delete', error);
  }

  const questionIndex = submittedQuestions.findIndex(q => q.id === parseInt(id));
  
  if (questionIndex === -1) {
    logger.error('Question not found for deletion', { id });
    return res.status(404).json({ error: 'Question not found' });
  }

  const deletedQuestion = submittedQuestions.splice(questionIndex, 1)[0];

  logger.info('Question deleted', { 
    questionId: id, 
    category: deletedQuestion.category,
    author: deletedQuestion.author 
  });

  res.json({
    success: true,
    message: 'Question deleted',
    question: deletedQuestion
  });
});

module.exports = router;