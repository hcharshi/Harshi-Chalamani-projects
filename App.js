import { useEffect, useState } from 'react';
import axios from 'axios';
import './CSS/App.css';

function App() {
  const [questions, setQuestions] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    axios.get('http://localhost:5002/api/admin/trivia') 
      .then(response => {
        setQuestions(response.data);
      })
      .catch(error => {
        setError('Failed to fetch trivia questions.');
        console.error('API Error:', error);
      });
  }, []);

  return (
    <div className="App">
      <header className="App-header">
        <h1>Trivia Questions</h1>
        {error && <p style={{ color: 'red' }}>{error}</p>}
        <ul>
          {questions.length > 0 ? (
            questions.map((q, index) => (
              <li key={index}>{q.question}</li>
            ))
          ) : (
            <p>Loading trivia...</p>
          )}
        </ul>
      </header>
    </div>
  );
}

export default App;
