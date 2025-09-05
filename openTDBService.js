// backend/services/openTDBService.js
const axios = require('axios');

class OpenTDBService {
  constructor() {
    this.baseURL = 'https://opentdb.com/api.php';
    this.categories = {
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
    
    // In-memory cache for demo (use database in production)
    this.cachedQuestions = [];
    this.lastFetchTime = null;
    this.fetchCount = 0;
  }

  // Fetch questions from OpenTDB API
  async fetchQuestionsFromAPI(amount = 50, category = null, difficulty = null) {
    try {
      let url = `${this.baseURL}?amount=${amount}`;
      
      // Add category if specified
      if (category && this.categories[category]) {
        url += `&category=${this.categories[category]}`;
      }
      
      // Add difficulty if specified
      if (difficulty) {
        url += `&difficulty=${difficulty}`;
      }

      console.log(`Fetching from OpenTDB: ${url}`);
      
      const response = await axios.get(url);
      
      if (response.data.response_code !== 0) {
        throw new Error(`OpenTDB API error: ${response.data.response_code}`);
      }

      return this.formatQuestions(response.data.results);
    } catch (error) {
      console.error('Error fetching from OpenTDB:', error);
      throw error;
    }
  }

  // Format questions to match your system
  formatQuestions(apiQuestions) {
    return apiQuestions.map((q, index) => {
      // Decode HTML entities
      const decodeHTML = (html) => {
        const txt = document.createElement('textarea');
        txt.innerHTML = html;
        return txt.value;
      };

      // For Node.js environment, use a simple decode function
      const decode = (str) => {
        return str
          .replace(/&quot;/g, '"')
          .replace(/&#039;/g, "'")
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&ldquo;/g, '"')
          .replace(/&rdquo;/g, '"');
      };

      // Combine incorrect and correct answers, then shuffle
      const allAnswers = [...q.incorrect_answers, q.correct_answer];
      const shuffledAnswers = this.shuffleArray(allAnswers);

      return {
        id: Date.now() + index,
        category: q.category,
        questionType: q.type === 'boolean' ? 'boolean' : 'multiple',
        difficulty: q.difficulty,
        text: decode(q.question),
        question: decode(q.question), // Both for compatibility
        correctAnswer: decode(q.correct_answer),
        answer: decode(q.correct_answer), // Both for compatibility
        answerOptions: shuffledAnswers.map(ans => decode(ans)),
        options: shuffledAnswers.map(ans => decode(ans)), // Both for compatibility
        source: 'OpenTDB',
        status: 'approved', // API questions are pre-approved
        createdAt: new Date().toISOString(),
        author: 'OpenTDB API'
      };
    });
  }

  // Shuffle array helper
  shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  // Admin refresh function
  async refreshQuestions(options = {}) {
    const {
      amount = 50,
      category = null,
      difficulty = null,
      appendToCache = false
    } = options;

    try {
      console.log('Admin triggered API refresh...');
      
      // Fetch new questions
      const newQuestions = await this.fetchQuestionsFromAPI(amount, category, difficulty);
      
      // Update cache
      if (appendToCache) {
        this.cachedQuestions = [...this.cachedQuestions, ...newQuestions];
      } else {
        this.cachedQuestions = newQuestions;
      }
      
      this.lastFetchTime = new Date();
      this.fetchCount++;

      // In production, save to database here
      // await this.saveToDatabase(newQuestions);

      return {
        success: true,
        questionsAdded: newQuestions.length,
        totalCached: this.cachedQuestions.length,
        lastFetch: this.lastFetchTime,
        fetchCount: this.fetchCount
      };
    } catch (error) {
      console.error('Error refreshing questions:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Get questions from cache (or database in production)
  async getQuestions(filter = {}) {
    const { category, difficulty, limit = 10 } = filter;
    
    let questions = [...this.cachedQuestions];
    
    // Apply filters
    if (category) {
      questions = questions.filter(q => q.category === category);
    }
    
    if (difficulty) {
      questions = questions.filter(q => q.difficulty === difficulty);
    }
    
    // Shuffle and limit
    questions = this.shuffleArray(questions).slice(0, limit);
    
    return questions;
  }

  // Get available categories
  getCategories() {
    return Object.keys(this.categories);
  }

  // Get cache status
  getCacheStatus() {
    return {
      totalQuestions: this.cachedQuestions.length,
      lastFetchTime: this.lastFetchTime,
      fetchCount: this.fetchCount,
      categoriesAvailable: this.getCategories()
    };
  }

  // For scheduled/periodic refresh (could be called by a cron job)
  async periodicRefresh() {
    console.log('Running periodic question refresh...');
    
    // Fetch questions for each category
    const results = [];
    
    for (const [categoryName, categoryId] of Object.entries(this.categories)) {
      try {
        const result = await this.refreshQuestions({
          amount: 10, // 10 per category
          category: categoryName,
          appendToCache: true
        });
        results.push({ category: categoryName, ...result });
        
        // Add delay to respect API rate limits
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`Error fetching ${categoryName}:`, error);
      }
    }
    
    return results;
  }
}

// Export singleton instance
module.exports = new OpenTDBService();