import React, { useState, useEffect } from "react";
import "../CSS/Leaderboard.css";

export default function Leaderboard() {
  const [leaderboardType, setLeaderboardType] = useState("alltime");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const categories = [
    "General Knowledge",
    "Entertainment",
    "Science",
    "Sports",
    "Geography",
    "History",
    "Art",
    "Animals",
    "Politics",
    "Vehicles"
  ];

  const leaderboardTypes = [
    { value: "daily", label: "Daily", icon: "D" },
    { value: "weekly", label: "Weekly", icon: "W" },
    { value: "monthly", label: "Monthly", icon: "M" },
    { value: "alltime", label: "All Time", icon: "AT" },
    { value: "category", label: "By Category", icon: "C" },
    { value: "user", label: "Personal Best", icon: "U" }
  ];

  useEffect(() => {
    fetchLeaderboard();
  }, [leaderboardType, selectedCategory]);

  const fetchLeaderboard = async () => {
    setLoading(true);
    setError("");
    
    try {
      let url = `http://localhost:5002/api/leaderboard/${leaderboardType}`;
      
      // Add category parameter if viewing category leaderboard
      if (leaderboardType === "category" && selectedCategory) {
        url += `?category=${encodeURIComponent(selectedCategory)}`;
      }
      
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error("Failed to fetch leaderboard");
      }
      
      const data = await response.json();
      setLeaderboardData(data.leaderboard || []);
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
      setError("Failed to load leaderboard. Please try again.");
      setLeaderboardData([]);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString() + " " + date.toLocaleTimeString();
  };

  const formatTimePeriod = (type) => {
    const now = new Date();
    switch (type) {
      case "daily":
        return `Today (${now.toLocaleDateString()})`;
      case "weekly":
        const weekStart = new Date(now.setDate(now.getDate() - now.getDay()));
        return `Week of ${weekStart.toLocaleDateString()}`;
      case "monthly":
        return `${now.toLocaleString('default', { month: 'long', year: 'numeric' })}`;
      case "alltime":
        return "All Time Records";
      default:
        return "";
    }
  };

  const getRankEmoji = (rank) => {
    switch (rank) {
      case 1: return "";
      case 2: return "";
      case 3: return "";
      default: return "";
    }
  };

  const getRankClass = (rank) => {
    switch (rank) {
      case 1: return "gold";
      case 2: return "silver";
      case 3: return "bronze";
      default: return "";
    }
  };

  return (
    <div className="leaderboard-container">
      <div className="leaderboard-content">
        <h1 className="leaderboard-title">
          <span className="trophy-icon">🏆</span>
          Trivia Leaderboard
        </h1>

        <div className="leaderboard-controls">
          <div className="type-selector">
            {leaderboardTypes.map(type => (
              <button
                key={type.value}
                className={`type-btn ${leaderboardType === type.value ? 'active' : ''}`}
                onClick={() => {
                  setLeaderboardType(type.value);
                  if (type.value !== "category") {
                    setSelectedCategory("");
                  }
                }}
              >
                <span className="type-icon">{type.icon}</span>
                <span className="type-label">{type.label}</span>
              </button>
            ))}
          </div>

          {leaderboardType === "category" && (
            <div className="category-selector">
              <label htmlFor="category">Select Category:</label>
              <select
                id="category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="category-dropdown"
              >
                <option value="">All Categories</option>
                {categories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="time-period">
          {formatTimePeriod(leaderboardType)}
          {leaderboardType === "category" && selectedCategory && ` - ${selectedCategory}`}
        </div>

        {loading ? (
          <div className="loading">
            <div className="spinner"></div>
            <p>Loading leaderboard...</p>
          </div>
        ) : error ? (
          <div className="error-message">
            <p>{error}</p>
            <button onClick={fetchLeaderboard} className="retry-btn">
              Retry
            </button>
          </div>
        ) : leaderboardData.length === 0 ? (
          <div className="no-data">
            <p>No scores recorded yet. Be the first to play!</p>
          </div>
        ) : (
          <div className="leaderboard-table">
            <div className="table-header">
              <div className="rank-col">Rank</div>
              <div className="player-col">Player</div>
              <div className="score-col">Score</div>
              {leaderboardType === "category" && !selectedCategory && (
                <div className="category-col">Category</div>
              )}
              <div className="date-col">Date</div>
            </div>
            
            <div className="table-body">
              {leaderboardData.map((entry, index) => (
                <div
                  key={index}
                  className={`table-row ${getRankClass(index + 1)}`}
                >
                  <div className="rank-col">
                    <span className="rank-number">{index + 1}</span>
                    <span className="rank-emoji">{getRankEmoji(index + 1)}</span>
                  </div>
                  <div className="player-col">
                    <div className="player-name">{entry.username || entry.name}</div>
                    {entry.quizCount && (
                      <div className="quiz-count">{entry.quizCount} quizzes played</div>
                    )}
                  </div>
                  <div className="score-col">
                    <span className="score-value">{entry.score}</span>
                    <span className="score-label">points</span>
                  </div>
                  {leaderboardType === "category" && !selectedCategory && (
                    <div className="category-col">{entry.category || "Mixed"}</div>
                  )}
                  <div className="date-col">
                    {formatDate(entry.timestamp || entry.lastPlayed)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="leaderboard-footer">
          <button 
            onClick={fetchLeaderboard} 
            className="refresh-btn"
            disabled={loading}
          >
            Refresh
          </button>
          <div className="last-updated">
            Last updated: {new Date().toLocaleTimeString()}
          </div>
        </div>
      </div>
    </div>
  );
}