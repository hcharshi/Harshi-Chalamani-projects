import React, { useState, useEffect } from "react";
import "../CSS/ViewSubmittedQuestions.css";

export default function ViewSubmittedQuestions() {
  const [questions, setQuestions] = useState([]);
  const [filteredQuestions, setFilteredQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  // Filters
  const [filterCategory, setFilterCategory] = useState("");
  const [filterUsername, setFilterUsername] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [sortBy, setSortBy] = useState("date");
  const [limit, setLimit] = useState(10);

  const categories = [
    "All Categories",
    "General Knowledge",
    "Entertainment",
    "Science",
    "Sports",
    "Geography",
    "History",
    "Politics",
    "Art",
    "Animals",
    "Vehicles"
  ];

  useEffect(() => {
    fetchQuestions();
  }, []);

  useEffect(() => {
    applyFiltersAndSort();
  }, [questions, filterCategory, filterUsername, filterStatus, sortBy, limit]);

  const fetchQuestions = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("http://localhost:5002/api/questions/submitted");
      
      if (response.ok) {
        const data = await response.json();
        setQuestions(data.questions || []);
      } else {
        setError("Failed to fetch submitted questions");
      }
    } catch (error) {
      console.error("Error fetching questions:", error);
      setError("Error loading questions");
    } finally {
      setLoading(false);
    }
  };

  const applyFiltersAndSort = () => {
    let filtered = [...questions];

    // Apply category filter
    if (filterCategory && filterCategory !== "All Categories") {
      filtered = filtered.filter(q => q.category === filterCategory);
    }

    // Apply username filter
    if (filterUsername) {
      filtered = filtered.filter(q => 
        q.author.toLowerCase().includes(filterUsername.toLowerCase())
      );
    }

    // Apply status filter
    if (filterStatus !== "all") {
      filtered = filtered.filter(q => q.status === filterStatus);
    }

    // Apply sorting
    switch (sortBy) {
      case "date":
        filtered.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
        break;
      case "category":
        filtered.sort((a, b) => a.category.localeCompare(b.category));
        break;
      case "username":
        filtered.sort((a, b) => a.author.localeCompare(b.author));
        break;
      case "status":
        filtered.sort((a, b) => a.status.localeCompare(b.status));
        break;
      default:
        break;
    }

    // Apply limit
    filtered = filtered.slice(0, limit);

    setFilteredQuestions(filtered);
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: { text: "Pending", class: "pending" },
      approved: { text: "Approved", class: "approved" },
      rejected: { text: "Rejected", class: "rejected" }
    };
    
    const badge = badges[status] || badges.pending;
    return <span className={`status-badge ${badge.class}`}>{badge.text}</span>;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="view-questions-container">
        <div className="loading">Loading submitted questions...</div>
      </div>
    );
  }

  return (
    <div className="view-questions-container">
      <div className="view-questions-content">
        <h1>Submitted Trivia Questions</h1>
        
        {/* Filters Section */}
        <div className="filters-section">
          <div className="filter-row">
            <div className="filter-group">
              <label>Category</label>
              <select 
                value={filterCategory} 
                onChange={(e) => setFilterCategory(e.target.value)}
              >
                {categories.map(cat => (
                  <option key={cat} value={cat === "All Categories" ? "" : cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label>Username</label>
              <input
                type="text"
                placeholder="Filter by username..."
                value={filterUsername}
                onChange={(e) => setFilterUsername(e.target.value)}
              />
            </div>

            <div className="filter-group">
              <label>Status</label>
              <select 
                value={filterStatus} 
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          <div className="filter-row">
            <div className="filter-group">
              <label>Sort By</label>
              <select 
                value={sortBy} 
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="date">Date (Newest First)</option>
                <option value="category">Category</option>
                <option value="username">Username</option>
                <option value="status">Status</option>
              </select>
            </div>

            <div className="filter-group">
              <label>Show</label>
              <select 
                value={limit} 
                onChange={(e) => setLimit(parseInt(e.target.value))}
              >
                <option value="10">10 Questions</option>
                <option value="25">25 Questions</option>
                <option value="50">50 Questions</option>
                <option value="100">100 Questions</option>
              </select>
            </div>

            <div className="filter-group">
              <button onClick={fetchQuestions} className="refresh-btn">
                🔄 Refresh
              </button>
            </div>
          </div>
        </div>

        {/* Results Summary */}
        <div className="results-summary">
          Showing {filteredQuestions.length} of {questions.length} questions
        </div>

        {/* Questions List */}
        {error ? (
          <div className="error-message">{error}</div>
        ) : filteredQuestions.length === 0 ? (
          <div className="no-results">No questions found matching your filters.</div>
        ) : (
          <div className="questions-list">
            {filteredQuestions.map((question, index) => (
              <div key={question.id || index} className="question-card">
                <div className="question-header">
                  <div className="question-meta">
                    <span className="category-tag">{question.category}</span>
                    <span className="difficulty-tag {question.difficulty}">
                      {question.difficulty}
                    </span>
                    {getStatusBadge(question.status)}
                  </div>
                  <div className="question-info">
                    <span className="author">By: {question.author}</span>
                    <span className="date">{formatDate(question.submittedAt)}</span>
                  </div>
                </div>

                <div className="question-body">
                  <h3 className="question-text">{question.text}</h3>
                  
                  <div className="answer-options">
                    <h4>Options:</h4>
                    {question.questionType === "boolean" ? (
                      <div className="options-list boolean">
                        <div className={`option ${question.correctAnswer === "True" ? "correct" : ""}`}>
                          True {question.correctAnswer === "True" && "✓"}
                        </div>
                        <div className={`option ${question.correctAnswer === "False" ? "correct" : ""}`}>
                          False {question.correctAnswer === "False" && "✓"}
                        </div>
                      </div>
                    ) : (
                      <div className="options-list multiple">
                        {question.answerOptions.map((option, idx) => (
                          <div 
                            key={idx} 
                            className={`option ${option === question.correctAnswer ? "correct" : ""}`}
                          >
                            {String.fromCharCode(65 + idx)}. {option}
                            {option === question.correctAnswer && " ✓"}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {question.reviewNotes && (
                    <div className="review-notes">
                      <strong>Review Notes:</strong> {question.reviewNotes}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}