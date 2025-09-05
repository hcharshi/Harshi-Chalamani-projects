// backend/routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const axios = require('axios');

// Simple in-memory cache
let cachedQuestions = [];
let lastFetchTime = null;
let fetchCount = 0;

// OpenTDB category mapping
const categoryMap = {
  'General Knowledge': 9,
  'Entertainment': 11,
  'Science': 17,
  'Sports': 21,
  'Geography': 22,
  'History': 23,
  'Politics': 24,
  'Art': 25,
  'Animals': 27,
  'Vehicles': 28
};

// Helper function to decode HTML entities
const decodeHTML = (html) => {
  return html
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&ldquo;/g, '"')
    .replace(/&rdquo;/g, '"')
    .replace(/&rsquo;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&ndash;/g, "-")
    .replace(/&eacute;/g, "é")
    .replace(/&ouml;/g, "ö");
};

// Test route
router.get('/test', (req, res) => {
  res.json({ message: 'Admin routes are working!' });
});

// Get cache status
router.get('/trivia/status', (req, res) => {
  console.log('GET /api/admin/trivia/status called');
  res.json({
    totalQuestions: cachedQuestions.length,
    lastFetchTime: lastFetchTime,
    fetchCount: fetchCount,
    categoriesAvailable: Object.keys(categoryMap)
  });
});

// Refresh questions from OpenTDB
router.post('/trivia/refresh', async (req, res) => {
  console.log('POST /api/admin/trivia/refresh called');
  const { amount = 50, category = '', difficulty = '', appendToCache = false } = req.body;
  
  try {
    // Build OpenTDB API URL
    let url = `https://opentdb.com/api.php?amount=${Math.min(amount, 50)}`;
    
    // Add category if specified
    if (category && categoryMap[category]) {
      url += `&category=${categoryMap[category]}`;
    }
    
    // Add difficulty if specified
    if (difficulty && ['easy', 'medium', 'hard'].includes(difficulty)) {
      url += `&difficulty=${difficulty}`;
    }
    
    console.log('Fetching from OpenTDB:', url);
    
    // Fetch from OpenTDB
    const response = await axios.get(url);
    
    if (response.data.response_code !== 0) {
      console.log('OpenTDB response code:', response.data.response_code);
      return res.json({
        success: false,
        error: 'OpenTDB API returned no results. Try different parameters.',
        questionsAdded: 0,
        totalCached: cachedQuestions.length
      });
    }
    
    // Format questions
    const newQuestions = response.data.results.map((q, index) => {
      // Combine and shuffle answers
      const allAnswers = [...q.incorrect_answers, q.correct_answer];
      const shuffledAnswers = allAnswers.sort(() => Math.random() - 0.5);
      
      return {
        id: Date.now() + index,
        category: q.category,
        text: decodeHTML(q.question),
        question: decodeHTML(q.question),
        options: shuffledAnswers.map(a => decodeHTML(a)),
        answerOptions: shuffledAnswers.map(a => decodeHTML(a)),
        correctAnswer: decodeHTML(q.correct_answer),
        answer: decodeHTML(q.correct_answer),
        difficulty: q.difficulty,
        questionType: q.type === 'boolean' ? 'boolean' : 'multiple',
        source: 'OpenTDB',
        status: 'approved'
      };
    });
    
    // Update cache
    if (appendToCache) {
      cachedQuestions = [...cachedQuestions, ...newQuestions];
    } else {
      cachedQuestions = newQuestions;
    }
    
    lastFetchTime = new Date();
    fetchCount++;
    
    console.log(`Added ${newQuestions.length} questions to cache`);
    
    res.json({
      success: true,
      questionsAdded: newQuestions.length,
      totalCached: cachedQuestions.length,
      lastFetch: lastFetchTime,
      fetchCount: fetchCount
    });
    
  } catch (error) {
    console.error('Error fetching from OpenTDB:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch from OpenTDB: ' + error.message
    });
  }
});

// Refresh all categories
router.post('/trivia/refresh-all', async (req, res) => {
  console.log('POST /api/admin/trivia/refresh-all called');
  const results = [];
  let totalAdded = 0;
  
  for (const [categoryName, categoryId] of Object.entries(categoryMap)) {
    try {
      // Fetch 5 questions per category to avoid overwhelming
      const url = `https://opentdb.com/api.php?amount=5&category=${categoryId}`;
      console.log(`Fetching ${categoryName}...`);
      
      const response = await axios.get(url);
      
      if (response.data.response_code === 0) {
        const newQuestions = response.data.results.map((q, index) => {
          const allAnswers = [...q.incorrect_answers, q.correct_answer];
          const shuffledAnswers = allAnswers.sort(() => Math.random() - 0.5);
          
          return {
            id: Date.now() + totalAdded + index,
            category: q.category,
            text: decodeHTML(q.question),
            question: decodeHTML(q.question),
            options: shuffledAnswers.map(a => decodeHTML(a)),
            answerOptions: shuffledAnswers.map(a => decodeHTML(a)),
            correctAnswer: decodeHTML(q.correct_answer),
            answer: decodeHTML(q.correct_answer),
            difficulty: q.difficulty,
            questionType: q.type === 'boolean' ? 'boolean' : 'multiple',
            source: 'OpenTDB',
            status: 'approved'
          };
        });
        
        cachedQuestions = [...cachedQuestions, ...newQuestions];
        totalAdded += newQuestions.length;
        
        results.push({
          category: categoryName,
          questionsAdded: newQuestions.length,
          success: true
        });
      } else {
        results.push({
          category: categoryName,
          questionsAdded: 0,
          success: false,
          error: 'No questions available'
        });
      }
      
      // Add delay to respect rate limits
      await new Promise(resolve => setTimeout(resolve, 500));
      
    } catch (error) {
      results.push({
        category: categoryName,
        questionsAdded: 0,
        success: false,
        error: error.message
      });
    }
  }
  
  lastFetchTime = new Date();
  fetchCount++;
  
  res.json({
    success: true,
    message: 'All categories refreshed',
    results: results,
    totalAdded: totalAdded,
    totalCached: cachedQuestions.length
  });
});

// Get cached questions (for testing)
router.get('/trivia/questions', (req, res) => {
  const { limit = 10 } = req.query;
  res.json({
    questions: cachedQuestions.slice(0, parseInt(limit)),
    total: cachedQuestions.length
  });
});

console.log('Admin routes with OpenTDB integration loaded');

module.exports = router;
// Export cached questions for use in other modules
module.exports.cachedQuestions = cachedQuestions;