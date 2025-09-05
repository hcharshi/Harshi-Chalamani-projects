import React, { useState } from "react";
import "../CSS/SubmitQuestion.css";

export default function SubmitQuestion() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    category: "",
    text: "",
    answerOptions: ["", "", "", ""],
    correctAnswer: "",
    questionType: "multiple",
    difficulty: "medium",
    author: "" // Should come from logged-in user
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const categories = [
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

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleAnswerOptionChange = (index, value) => {
    const newOptions = [...formData.answerOptions];
    newOptions[index] = value;
    setFormData(prev => ({
      ...prev,
      answerOptions: newOptions
    }));
  };

  const handleQuestionTypeChange = (e) => {
    const type = e.target.value;
    setFormData(prev => ({
      ...prev,
      questionType: type,
      answerOptions: type === "boolean" ? ["True", "False"] : ["", "", "", ""],
      correctAnswer: ""
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    // Validation
    if (!formData.category || !formData.text || !formData.correctAnswer || !formData.author) {
      setMessage("Please fill in all required fields!");
      setLoading(false);
      return;
    }

    // For multiple choice, check if at least 2 options are filled
    if (formData.questionType === "multiple") {
      const filledOptions = formData.answerOptions.filter(opt => opt.trim() !== "");
      if (filledOptions.length < 2) {
        setMessage("Please provide at least 2 answer options!");
        setLoading(false);
        return;
      }
    }

    try {
      const response = await fetch("http://localhost:5002/api/questions/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          answerOptions: formData.questionType === "multiple" 
            ? formData.answerOptions.filter(opt => opt.trim() !== "")
            : formData.answerOptions,
          submittedAt: new Date().toISOString()
        }),
      });

      const data = await response.json();
      
      if (response.ok) {
        setMessage("Question submitted successfully! It will be reviewed by a manager.");
        // Reset form
        setFormData({
          category: "",
          text: "",
          answerOptions: ["", "", "", ""],
          correctAnswer: "",
          questionType: "multiple",
          difficulty: "medium",
          author: formData.author // Keep author
        });
        
        // Close modal after 2 seconds
        setTimeout(() => {
          setIsModalOpen(false);
          setMessage("");
        }, 2000);
      } else {
        setMessage(data.error || "Failed to submit question");
      }
    } catch (error) {
      console.error("Error submitting question:", error);
      setMessage("Error submitting question. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="submit-question-container">
      <div className="submit-question-content">
        <h1>Submit a Trivia Question</h1>
        <p className="description">
          Have an interesting trivia question? Submit it here for review!
          Approved questions will be added to our quiz pool.
        </p>

        <button 
          onClick={() => setIsModalOpen(true)}
          className="open-modal-btn"
        >
          <span className="btn-icon">➕</span>
          Submit New Question
        </button>

        {/* Modal */}
        {isModalOpen && (
          <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Submit Trivia Question</h2>
                <button 
                  className="close-btn"
                  onClick={() => setIsModalOpen(false)}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="question-form">
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="author">Your Name *</label>
                    <input
                      type="text"
                      id="author"
                      name="author"
                      value={formData.author}
                      onChange={handleInputChange}
                      placeholder="Enter your name"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="category">Category *</label>
                    <select
                      id="category"
                      name="category"
                      value={formData.category}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="">Select a category</option>
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="questionType">Question Type *</label>
                    <select
                      id="questionType"
                      name="questionType"
                      value={formData.questionType}
                      onChange={handleQuestionTypeChange}
                    >
                      <option value="multiple">Multiple Choice</option>
                      <option value="boolean">True/False</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="difficulty">Difficulty *</label>
                    <select
                      id="difficulty"
                      name="difficulty"
                      value={formData.difficulty}
                      onChange={handleInputChange}
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                </div>

                <div className="form-group full-width">
                  <label htmlFor="text">Question *</label>
                  <textarea
                    id="text"
                    name="text"
                    value={formData.text}
                    onChange={handleInputChange}
                    placeholder="Enter your trivia question here..."
                    rows="3"
                    required
                  />
                </div>

                <div className="form-group full-width">
                  <label>Answer Options *</label>
                  {formData.questionType === "multiple" ? (
                    <div className="answer-options">
                      {formData.answerOptions.map((option, index) => (
                        <input
                          key={index}
                          type="text"
                          value={option}
                          onChange={(e) => handleAnswerOptionChange(index, e.target.value)}
                          placeholder={`Option ${String.fromCharCode(65 + index)}`}
                          className="answer-option"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="true-false-info">
                      Options: True / False
                    </div>
                  )}
                </div>

                <div className="form-group full-width">
                  <label htmlFor="correctAnswer">Correct Answer *</label>
                  {formData.questionType === "multiple" ? (
                    <select
                      id="correctAnswer"
                      name="correctAnswer"
                      value={formData.correctAnswer}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="">Select correct answer</option>
                      {formData.answerOptions.map((option, index) => (
                        option.trim() && (
                          <option key={index} value={option}>
                            Option {String.fromCharCode(65 + index)}: {option}
                          </option>
                        )
                      ))}
                    </select>
                  ) : (
                    <select
                      id="correctAnswer"
                      name="correctAnswer"
                      value={formData.correctAnswer}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="">Select correct answer</option>
                      <option value="True">True</option>
                      <option value="False">False</option>
                    </select>
                  )}
                </div>

                {message && (
                  <div className={`message ${message.includes('success') ? 'success' : 'error'}`}>
                    {message}
                  </div>
                )}

                <div className="form-actions">
                  <button 
                    type="button" 
                    onClick={() => setIsModalOpen(false)}
                    className="cancel-btn"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    disabled={loading}
                    className="submit-btn"
                  >
                    {loading ? "Submitting..." : "Submit Question"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}