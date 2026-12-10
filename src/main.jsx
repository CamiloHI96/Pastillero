import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { ErrorBoundaryVista } from './components/FeedbackUI.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundaryVista resetKey="root">
      <App />
    </ErrorBoundaryVista>
  </React.StrictMode>
);
