import React, { useState, useEffect } from "react";
import "../CSS/PendingQuestions.css";

export default function PendingQuestions() {
  const [pendingQuestions, setPendingQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  const [reviewNotes, setReviewNotes] = useState({});
  const [limit, setLimit] = useState(10);
  const [processingId, setProcessingId] = useState(null);

  useEffect(() => {
    fetchPendingQuestions();
  }, [limit]);

  const fetchPendingQuestions = async () => {
    setLoading(true);
    try {
      const response = await fetch(`http://localhost:5002/api/questions/pending?limit=${limit}`);
      const data = await response.json();
      setPendingQuestions(data.questions || []);
    } catch (error) {
      console.error("Error fetching pending questions:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (questionId, status) => {
    setProcessingId(questionId);
    try {
      const response = await fetch(`http://localhost:5002/api/questions/review/${questionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          status,
          reviewedBy: "Manager",
          reviewNotes: reviewNotes[questionId] || ""
        })
      });

      if (response.ok) {
        alert(`Question ${status}!`);
        fetchPendingQuestions();
        setReviewNotes(prev => {
          const updated = {...prev};
          delete updated[questionId];
          return updated;
        });
      }
    } catch (error) {
      console.error(`Error ${status} question:`, error);
      alert(`Failed to ${status} question`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleNotesChange = (questionId, notes) => {
    setReviewNotes(prev => ({
      ...prev,
      [questionId]: notes
    }));
  };

  if (loading) {
    return <div className="loading">Loading pending questions...</div>;
  }

  return (
    <div className="pending-questions-container">
      <h1>Pending Questions Review</h1>
      
      <div className="controls">
        <label>
          Show:
          <select value={limit} onChange={(e) => setLimit(parseInt(e.target.value))}>
            <option value="10">10</option>
            <option value="25">25</option>
            <option value="50">50</option>
            <option value="100">100</option>
          </select>
        </label>
      </div>

      {pendingQuestions.length === 0 ? (
        <p>No pending questions to review.</p>
      ) : (
        <div className="questions-grid">
          {pendingQuestions.map((question) => (
            <div key={question.id} className="question-card">
              <div className="question-header">
                <span className="category">{question.category}</span>
                <span className="author">By: {question.author}</span>
              </div>
              
              <h3>{question.text}</h3>
              
              <div className="options">
                {question.questionType === "boolean" ? (
                  <>
                    <div className={`option ${question.correctAnswer === "True" ? "correct" : ""}`}>
                      True
                    </div>
                    <div className={`option ${question.correctAnswer === "False" ? "correct" : ""}`}>
                      False
                    </div>
                  </>
                ) : (
                  question.answerOptions.map((option, idx) => (
                    <div 
                      key={idx} 
                      className={`option ${option === question.correctAnswer ? 'correct' : ''}`}
                    >
                      {option}
                    </div>
                  ))
                )}
              </div>

              <div className="review-section">
                <textarea
                  placeholder="Review notes (optional)"
                  value={reviewNotes[question.id] || ""}
                  onChange={(e) => handleNotesChange(question.id, e.target.value)}
                  disabled={processingId === question.id}
                />
                
                <div className="actions">
                  <button 
                    className="approve-btn"
                    onClick={() => handleReview(question.id, 'approved')}
                    disabled={processingId === question.id}
                  >
                    {processingId === question.id ? "Processing..." : "Approve"}
                  </button>
                  <button 
                    className="reject-btn"
                    onClick={() => handleReview(question.id, 'rejected')}
                    disabled={processingId === question.id}
                  >
                    {processingId === question.id ? "Processing..." : "Reject"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}