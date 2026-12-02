import React from 'react';
import { Sparkles, Brain, Bot, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Topbar({ currentTab, setCurrentTab, onOpenDiagnostic }) {
  const { user, profile } = useAuth();

  const getPageTitle = () => {
    switch (currentTab) {
      case 'dashboard': return user?.role === 'instructor' ? 'Instructor Portal & Student Progress' : 'Learner Dashboard';
      case 'courses': return 'Course Catalog & Learning Materials';
      case 'tutor': return 'AI Socratic Tutor (RAG-Grounded)';
      case 'quizzes': return 'Adaptive Assessment & Quiz Hub';
      case 'interventions': return 'Struggle Detection & Remedial Flashcards';
      case 'analytics': return 'Mastery Trajectory & Analytics';
      default: return 'LearnGen Platform';
    }
  };

  return (
    <header className="topbar">
      <div>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          {getPageTitle()}
        </h2>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          {user?.role === 'instructor' 
            ? `Welcome back, ${user?.full_name || 'Instructor'} \u2022 Role: Certified Educator`
            : `Welcome back, ${user?.full_name?.split(' ')[0] || 'Learner'} \u2022 Current Pace: ${profile?.preferred_difficulty || 'Medium'}`
          }
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <button 
          onClick={() => setCurrentTab('tutor')}
          className="btn btn-secondary btn-sm"
          style={{ gap: '0.4rem' }}
        >
          <Bot size={15} color="var(--primary)" />
          <span>Ask AI Tutor</span>
        </button>

        <button 
          onClick={onOpenDiagnostic}
          className="btn btn-primary btn-sm"
          style={{ gap: '0.4rem' }}
        >
          <Compass size={15} />
          <span>Diagnostic Test</span>
        </button>
      </div>
    </header>
  );
}

