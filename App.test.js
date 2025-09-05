import { render, screen } from '@testing-library/react';
import App from './App';

test('renders Trivia Questions heading', () => {
  render(<App />);
  const heading = screen.getByText(/trivia questions/i);
  expect(heading).toBeInTheDocument();
});
