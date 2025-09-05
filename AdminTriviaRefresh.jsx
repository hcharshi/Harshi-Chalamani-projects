import React, { useState, useEffect } from "react";
import "../CSS/AdminTriviaRefresh.css";

export default function AdminTriviaRefresh() {
  const [loading, setLoading] = useState(false);
  const [cacheStatus, setCacheStatus] = useState(null);
  const [refreshResult, setRefreshResult] = useState(null);
  const [error, setError] = useState("");
  
  // Refresh options
  const [refreshOptions, setRefreshOptions] = useState({
    amount: 50,
    category: "",
    difficulty: "",
    appendToCache: false
  });

  const categories = [
    { value: "", label: "All Categories" },
    { value: "General Knowledge", label: "General Knowledge" },
    { value: "Entertainment", label: "Entertainment" },
    { value: "Science", label: "Science" },
    { value: "Sports", label: "Sports" },
    { value: "Geography", label: "Geography" },
    { value: "History", label: "History" },
    { value: "Politics", label: "Politics" },
    { value: "Art", label: "Art" },
    { value: "Animals", label: "Animals" },
    { value: "Vehicles", label: "Vehicles" }
  ];

  const difficulties = [
    { value: "", label: "All Difficulties" },
    { value: "easy", label: "Easy" },
    { value: "medium", label: "Medium" },
    { value: "hard", label: "Hard" }
  ];

  // Fetch cache status on mount
  useEffect(() => {
    fetchCacheStatus();
  }, []);

  const fetchCacheStatus = async () => {
    try {
      const response = await fetch("http://localhost:5002/api/admin/trivia/status");
      if (response.ok) {
        const data = await response.json();
        setCacheStatus(data);
      }
    } catch (error) {
      console.error("Error fetching cache status:", error);
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    setError("");
    setRefreshResult(null);

    try {
      const response = await fetch("http://localhost:5002/api/admin/trivia/refresh", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(refreshOptions),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setRefreshResult(data);
        // Refresh cache status
        fetchCacheStatus();
      } else {
        setError(data.error || "Failed to refresh questions");
      }
    } catch (error) {
      console.error("Error refreshing questions:", error);
      setError("Failed to connect to server");
    } finally {
      setLoading(false);
    }
  };

  const handlePeriodicRefresh = async () => {
    if (!window.confirm("This will fetch questions for ALL categories (100+ questions). Continue?")) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch("http://localhost:5002/api/admin/trivia/refresh-all", {
        method: "POST",
      });

      const data = await response.json();

      if (response.ok) {
        alert("Periodic refresh completed! Check console for details.");
        fetchCacheStatus();
      } else {
        setError("Failed to perform periodic refresh");
      }
    } catch (error) {
      setError("Failed to connect to server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-refresh-container">
      <div className="admin-refresh-content">
        <h1>Admin: Trivia API Refresh</h1>
        <p className="admin-description">
          Manually fetch new questions from OpenTDB API to update the question pool.
        </p>

        {/* Cache Status */}
        <div className="cache-status-card">
          <h3>Current Cache Status</h3>
          {cacheStatus ? (
            <>
              <div className="status-item">
                <span className="status-label">Total Questions:</span>
                <span className="status-value">{cacheStatus.totalQuestions}</span>
              </div>
              <div className="status-item">
                <span className="status-label">Last Fetch:</span>
                <span className="status-value">
                  {cacheStatus.lastFetchTime 
                    ? new Date(cacheStatus.lastFetchTime).toLocaleString()
                    : "Never"}
                </span>
              </div>
              <div className="status-item">
                <span className="status-label">Total Fetches:</span>
                <span className="status-value">{cacheStatus.fetchCount || 0}</span>
              </div>
            </>
          ) : (
            <p>Loading cache status...</p>
          )}
        </div>

        {/* Refresh Options */}
        <div className="refresh-options-card">
          <h3>Refresh Options</h3>
          
          <div className="form-group">
            <label>Number of Questions</label>
            <input
              type="number"
              min="1"
              max="50"
              value={refreshOptions.amount}
              onChange={(e) => setRefreshOptions({
                ...refreshOptions,
                amount: parseInt(e.target.value) || 50
              })}
            />
          </div>

          <div className="form-group">
            <label>Category</label>
            <select
              value={refreshOptions.category}
              onChange={(e) => setRefreshOptions({
                ...refreshOptions,
                category: e.target.value
              })}
            >
              {categories.map(cat => (
                <option key={cat.value} value={cat.value}>{cat.label}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Difficulty</label>
            <select
              value={refreshOptions.difficulty}
              onChange={(e) => setRefreshOptions({
                ...refreshOptions,
                difficulty: e.target.value
              })}
            >
              {difficulties.map(diff => (
                <option key={diff.value} value={diff.value}>{diff.label}</option>
              ))}
            </select>
          </div>

          <div className="form-group checkbox-group">
            <label>
              <input
                type="checkbox"
                checked={refreshOptions.appendToCache}
                onChange={(e) => setRefreshOptions({
                  ...refreshOptions,
                  appendToCache: e.target.checked
                })}
              />
              Append to existing cache (don't replace)
            </label>
          </div>

          <div className="refresh-buttons">
            <button
              onClick={handleRefresh}
              disabled={loading}
              className="refresh-btn primary"
            >
              {loading ? "Fetching..." : "Refresh Questions"}
            </button>

            <button
              onClick={handlePeriodicRefresh}
              disabled={loading}
              className="refresh-btn secondary"
            >
              Refresh All Categories
            </button>
          </div>
        </div>

        {/* Results */}
        {refreshResult && (
          <div className="refresh-result success">
            <h4>✅ Refresh Successful!</h4>
            <p>Added {refreshResult.questionsAdded} new questions</p>
            <p>Total cached: {refreshResult.totalCached} questions</p>
          </div>
        )}

        {error && (
          <div className="refresh-result error">
            <h4>❌ Error</h4>
            <p>{error}</p>
          </div>
        )}

        {/* Instructions */}
        <div className="instructions-card">
          <h3>ℹ️ Information</h3>
          <ul>
            <li>OpenTDB API has a limit of 50 questions per request</li>
            <li>Questions are automatically formatted and cached</li>
            <li>API questions are pre-approved and ready to use</li>
            <li>Use "Refresh All Categories" sparingly to avoid rate limits</li>
            <li>Cached questions persist until server restart (use database in production)</li>
          </ul>
        </div>
      </div>
    </div>
  );
}