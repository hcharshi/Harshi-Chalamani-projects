import React, { useState, useEffect } from "react";
import "../CSS/QuizSession.css";

export default function QuizSession() {
  const [phase, setPhase] = useState("lobby"); // lobby, waiting, playing, results
  const [username, setUsername] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [sessionData, setSessionData] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [score, setScore] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(60);
  
  // Quiz configuration for host
  const [quizConfig, setQuizConfig] = useState({
    category: "",
    numberOfQuestions: 10,
    timePerQuestion: 30
  });

  const categories = [
    { value: "", label: "Random (All Categories)" },
    { value: "General Knowledge", label: "General Knowledge" },
    { value: "Entertainment", label: "Entertainment" },
    { value: "Science", label: "Science" },
    { value: "Sports", label: "Sports" },
    { value: "Geography", label: "Geography" },
    { value: "History", label: "History" }
  ];

  // Countdown timer for waiting room
  useEffect(() => {
    if (phase === "waiting" && timeRemaining > 0) {
      const timer = setTimeout(() => {
        setTimeRemaining(time => time - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [phase, timeRemaining]);

  // Polling for session updates
  useEffect(() => {
    if (sessionId && (phase === "waiting" || phase === "playing")) {
      const interval = setInterval(async () => {
        try {
          const response = await fetch(`http://localhost:5002/api/quiz/${sessionId}/status?username=${username}`);
          const data = await response.json();
          
          if (data.success) {
            setSessionData(data.session);
            
            if (data.session.status === "active" && phase === "waiting") {
              setPhase("playing");
              setCurrentQuestion(data.currentQuestion);
            } else if (data.session.status === "completed") {
              setPhase("results");
            } else if (data.currentQuestion && phase === "playing") {
              // Only update question if it's actually a new question
              if (!currentQuestion || data.currentQuestion.index !== currentQuestion.index) {
                setCurrentQuestion(data.currentQuestion);
                setSelectedAnswer(null); // Only reset for new question
              }
            }
            
            if (data.userScore !== undefined) {
              setScore(data.userScore);
            }
          }
        } catch (error) {
          console.error("Polling error:", error);
        }
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [sessionId, phase, username, currentQuestion]);

  const handleStartQuiz = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("http://localhost:5002/api/quiz/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          ...quizConfig
        }),
      });

      const data = await response.json();
      if (response.ok) {
        setSessionId(data.sessionId);
        setIsHost(true);
        setPhase("waiting");
        setSessionData(data.session);
        setTimeRemaining(60);
      } else {
        setError(data.error || "Failed to start quiz");
      }
    } catch (error) {
      setError("Failed to connect to server");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinQuiz = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("http://localhost:5002/api/quiz/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, username }),
      });

      const data = await response.json();
      if (response.ok) {
        setPhase("waiting");
        setSessionData(data.session);
        setIsHost(false);
      } else {
        setError(data.error || "Failed to join quiz");
      }
    } catch (error) {
      setError("Failed to connect to server");
    } finally {
      setLoading(false);
    }
  };

  const handleStartGame = async () => {
    if (!isHost) return;
    
    setLoading(true);
    try {
      const response = await fetch(`http://localhost:5002/api/quiz/${sessionId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });

      const data = await response.json();
      if (response.ok) {
        // Phase change will happen via polling
      } else {
        setError(data.error || "Failed to start game");
      }
    } catch (error) {
      setError("Failed to start game");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!selectedAnswer) return;

    try {
      const response = await fetch(`http://localhost:5002/api/quiz/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, answer: selectedAnswer }),
      });

      const data = await response.json();
      if (response.ok) {
        setScore(data.currentScore);
        // Show feedback could be added here
      }
    } catch (error) {
      console.error("Submit error:", error);
    }
  };

  // LOBBY PHASE
  if (phase === "lobby") {
    return (
      <div className="quiz-container">
        <div className="quiz-box">
          <h1>🎮 Trivia Quiz Arena</h1>
          
          <input
            type="text"
            placeholder="Enter your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="username-input"
            maxLength={20}
          />

          <div className="lobby-sections">
            {/* START QUIZ SECTION */}
            <div className="start-section">
              <h3>Start New Quiz</h3>
              
              <select 
                value={quizConfig.category}
                onChange={(e) => setQuizConfig({...quizConfig, category: e.target.value})}
                className="config-select"
              >
                {categories.map(cat => (
                  <option key={cat.value} value={cat.value}>{cat.label}</option>
                ))}
              </select>

              <select 
                value={quizConfig.numberOfQuestions}
                onChange={(e) => setQuizConfig({...quizConfig, numberOfQuestions: parseInt(e.target.value)})}
                className="config-select"
              >
                <option value="5">5 Questions</option>
                <option value="10">10 Questions</option>
                <option value="15">15 Questions</option>
                <option value="20">20 Questions</option>
              </select>

              <select 
                value={quizConfig.timePerQuestion}
                onChange={(e) => setQuizConfig({...quizConfig, timePerQuestion: parseInt(e.target.value)})}
                className="config-select"
              >
                <option value="15">15 seconds per question</option>
                <option value="30">30 seconds per question</option>
                <option value="45">45 seconds per question</option>
                <option value="60">60 seconds per question</option>
              </select>

              <button 
                onClick={handleStartQuiz} 
                disabled={!username || loading}
                className="primary-btn"
              >
                Create Quiz Room
              </button>
            </div>

            <div className="divider">OR</div>

            {/* JOIN QUIZ SECTION */}
            <div className="join-section">
              <h3>Join Existing Quiz</h3>
              <input
                type="text"
                placeholder="Enter Quiz ID"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                className="session-input"
              />
              
              <button 
                onClick={handleJoinQuiz} 
                disabled={!username || !sessionId || loading}
                className="secondary-btn"
              >
                Join Quiz
              </button>
            </div>
          </div>

          {error && <div className="error">{error}</div>}
        </div>
      </div>
    );
  }

  // WAITING ROOM PHASE
  if (phase === "waiting") {
    return (
      <div className="quiz-container">
        <div className="quiz-box">
          <h2>Quiz Waiting Room</h2>
          
          <div className="session-info">
            <p><strong>Quiz ID:</strong> {sessionId}</p>
            <p><strong>Host:</strong> {sessionData?.host}</p>
            <p><strong>Category:</strong> {sessionData?.category || "Random"}</p>
            <p><strong>Questions:</strong> {sessionData?.numberOfQuestions}</p>
          </div>

          <div className="participants">
            <h3>Players ({sessionData?.participants?.length || 0})</h3>
            <div className="player-list">
              {sessionData?.participants?.map((player, idx) => (
                <div key={idx} className="player">
                  {player} {player === sessionData.host && "👑"} {player === username && "(You)"}
                </div>
              ))}
            </div>
          </div>

          <div className="timer">
            <p>Auto-start in: <strong>{timeRemaining}s</strong></p>
          </div>
          
          {isHost && (
            <button 
              onClick={handleStartGame} 
              disabled={loading}
              className="primary-btn"
            >
              Start Quiz Now
            </button>
          )}
          
          {!isHost && <p className="waiting-text">Waiting for host to start the quiz...</p>}
        </div>
      </div>
    );
  }

  // PLAYING PHASE
  if (phase === "playing") {
    return (
      <div className="quiz-container">
        <div className="quiz-box">
          <div className="game-header">
            <span>Question {currentQuestion?.index || 1} of {currentQuestion?.total || 10}</span>
            <span>Score: {score}</span>
          </div>

          <h2 className="question">
            {currentQuestion?.text || "Loading question..."}
          </h2>
          
          <div className="options">
            {(currentQuestion?.options || ["Loading..."]).map((option, idx) => (
              <button
                key={idx}
                className={`option ${selectedAnswer === option ? "selected" : ""}`}
                onClick={() => setSelectedAnswer(option)}
                disabled={!currentQuestion}
              >
                {option}
              </button>
            ))}
          </div>
          
          <button 
            onClick={handleSubmitAnswer} 
            disabled={!selectedAnswer}
            className="primary-btn"
          >
            Submit Answer
          </button>
        </div>
      </div>
    );
  }

  // RESULTS PHASE
  if (phase === "results") {
    return (
      <div className="quiz-container">
        <div className="quiz-box">
          <h2>🏆 Quiz Complete!</h2>
          <p className="final-score">Your Final Score: <strong>{score} points</strong></p>
          
          <button 
            onClick={() => {
              setPhase("lobby");
              setSessionId("");
              setScore(0);
              setSelectedAnswer(null);
              setSessionData(null);
            }}
            className="primary-btn"
          >
            Play Again
          </button>
        </div>
      </div>
    );
  }

  return null;
}