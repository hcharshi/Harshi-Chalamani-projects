// backend/routes/leaderboardRoutes.js
const express = require('express');
const router = express.Router();

// In-memory storage for scores
// In production, this would be in a database
let allScores = [];

// Submit a score from quiz completion
router.post('/submit', (req, res) => {
  const { username, score, category, quizId, questionsAnswered, correctAnswers } = req.body;
  
  if (!username || score === undefined) {
    return res.status(400).json({ error: 'Username and score are required' });
  }
  
  const scoreEntry = {
    id: Date.now(),
    username,
    score,
    category: category || 'Mixed',
    quizId,
    questionsAnswered: questionsAnswered || 0,
    correctAnswers: correctAnswers || 0,
    timestamp: new Date().toISOString(),
    date: new Date().toDateString()
  };
  
  allScores.push(scoreEntry);
  console.log(`Score recorded: ${username} - ${score} points in ${category}`);
  
  res.json({ 
    success: true, 
    message: 'Score submitted successfully',
    entry: scoreEntry 
  });
});

// Get leaderboard by type
router.get('/:type', (req, res) => {
  const { type } = req.params;
  const { category, limit = 10 } = req.query;
  
  let filteredScores = [...allScores];
  const now = new Date();
  
  // Filter based on type
  switch (type) {
    case 'daily':
      filteredScores = filteredScores.filter(s => 
        new Date(s.timestamp).toDateString() === now.toDateString()
      );
      break;
      
    case 'weekly':
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      filteredScores = filteredScores.filter(s => 
        new Date(s.timestamp) >= weekAgo
      );
      break;
      
    case 'monthly':
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      filteredScores = filteredScores.filter(s => 
        new Date(s.timestamp) >= monthAgo
      );
      break;
      
    case 'alltime':
      // No filtering needed
      break;
      
    case 'category':
      if (category) {
        filteredScores = filteredScores.filter(s => 
          s.category.toLowerCase() === category.toLowerCase()
        );
      }
      break;
      
    case 'user':
      // Get best score for each user
      const userBests = {};
      filteredScores.forEach(s => {
        if (!userBests[s.username] || userBests[s.username].score < s.score) {
          userBests[s.username] = s;
        }
      });
      filteredScores = Object.values(userBests);
      break;
      
    case 'global':
      // All scores, no filtering
      break;
      
    default:
      return res.status(400).json({ error: 'Invalid leaderboard type' });
  }
  
  // Sort by score (highest first)
  filteredScores.sort((a, b) => b.score - a.score);
  
  // Apply limit
  const leaderboard = filteredScores.slice(0, parseInt(limit)).map((entry, index) => ({
    rank: index + 1,
    username: entry.username,
    score: entry.score,
    category: entry.category,
    questionsAnswered: entry.questionsAnswered,
    correctAnswers: entry.correctAnswers,
    accuracy: entry.questionsAnswered > 0 
      ? Math.round((entry.correctAnswers / entry.questionsAnswered) * 100) 
      : 0,
    timestamp: entry.timestamp,
    lastParticipated: entry.timestamp // Last time a score was achieved
  }));
  
  res.json({
    leaderboard,
    totalEntries: filteredScores.length,
    type,
    category: category || null,
    period: getPeriodDescription(type),
    lastUpdated: new Date().toISOString()
  });
});

// Get user statistics
router.get('/user/:username', (req, res) => {
  const { username } = req.params;
  
  const userScores = allScores.filter(s => 
    s.username.toLowerCase() === username.toLowerCase()
  );
  
  if (userScores.length === 0) {
    return res.json({
      username,
      totalGames: 0,
      highScore: 0,
      averageScore: 0,
      totalQuestions: 0,
      totalCorrect: 0,
      overallAccuracy: 0,
      favoriteCategory: null,
      lastPlayed: null
    });
  }
  
  // Calculate statistics
  const totalGames = userScores.length;
  const highScore = Math.max(...userScores.map(s => s.score));
  const averageScore = Math.round(
    userScores.reduce((sum, s) => sum + s.score, 0) / totalGames
  );
  
  const totalQuestions = userScores.reduce((sum, s) => sum + (s.questionsAnswered || 0), 0);
  const totalCorrect = userScores.reduce((sum, s) => sum + (s.correctAnswers || 0), 0);
  const overallAccuracy = totalQuestions > 0 
    ? Math.round((totalCorrect / totalQuestions) * 100) 
    : 0;
  
  // Find favorite category
  const categoryCount = {};
  userScores.forEach(s => {
    categoryCount[s.category] = (categoryCount[s.category] || 0) + 1;
  });
  const favoriteCategory = Object.entries(categoryCount)
    .sort(([,a], [,b]) => b - a)[0]?.[0] || null;
  
  const lastPlayed = userScores
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0].timestamp;
  
  res.json({
    username,
    totalGames,
    highScore,
    averageScore,
    totalQuestions,
    totalCorrect,
    overallAccuracy,
    favoriteCategory,
    lastPlayed,
    recentScores: userScores
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 5)
  });
});

// Get available categories
router.get('/categories/list', (req, res) => {
  const categories = [...new Set(allScores.map(s => s.category))];
  res.json({ categories });
});

// Clear all scores (admin only - in production, add authentication)
router.delete('/clear', (req, res) => {
  allScores = [];
  res.json({ message: 'All scores cleared' });
});

// Helper function
function getPeriodDescription(type) {
  const now = new Date();
  switch (type) {
    case 'daily':
      return `Today (${now.toLocaleDateString()})`;
    case 'weekly':
      return `This Week`;
    case 'monthly':
      return `This Month`;
    case 'alltime':
      return 'All Time';
    case 'global':
      return 'Global Rankings';
    case 'user':
      return 'Personal Best Scores';
    default:
      return '';
  }
}

// Export scores for other modules
module.exports = router;
module.exports.allScores = allScores;