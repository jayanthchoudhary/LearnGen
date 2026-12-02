import React, { useState, useEffect, useRef } from 'react';
import { BrainCircuit, Clock, CheckCircle, ArrowRight, ArrowLeft, AlertCircle } from 'lucide-react';
import { api } from '../services/api';

export default function AdaptiveQuiz({ quizId, onFinish, onCancel }) {
  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [questionTimers, setQuestionTimers] = useState({});
  const [timeRemaining, setTimeRemaining] = useState(600);
  const [submitting, setSubmitting] = useState(false);

  const answersRef = useRef({});
  const timersRef = useRef({});
  const submittingRef = useRef(false);
  const quizRef = useRef(null);
  const timeRemainingRef = useRef(600);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    timersRef.current = questionTimers;
  }, [questionTimers]);

  useEffect(() => {
    submittingRef.current = submitting;
  }, [submitting]);

  useEffect(() => {
    quizRef.current = quiz;
  }, [quiz]);

  useEffect(() => {
    timeRemainingRef.current = timeRemaining;
  }, [timeRemaining]);

  useEffect(() => {
    loadQuiz();
  }, [quizId]);

  useEffect(() => {
    if (!quiz || submitting) return;

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });

      setQuestionTimers((prev) => ({
        ...prev,
        [currentIndex]: (prev[currentIndex] || 0) + 1,
      }));
    }, 1000);

    return () => clearInterval(timer);
  }, [quiz, currentIndex, submitting]);

  const loadQuiz = async () => {
    try {
      setLoading(true);
      const data = await api.quizzes.getQuiz(quizId);
      setQuiz(data);
      const limitSec = (data.time_limit_minutes || 10) * 60;
      setTimeRemaining(limitSec);
      timeRemainingRef.current = limitSec;
    } catch (err) {
      alert(err.message || 'Failed to load quiz');
      onCancel();
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (questionId, option) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: option,
    }));
  };

  const handleSubmit = async () => {
    const qz = quizRef.current || quiz;
    if (!qz || submittingRef.current) return;

    try {
      setSubmitting(true);
      submittingRef.current = true;
      const limitSec = (qz.time_limit_minutes || 10) * 60;
      const totalTime = limitSec - (timeRemainingRef.current || 0);
      
      const currentAns = answersRef.current;
      const currentTimers = timersRef.current;

      const formattedAnswers = qz.questions.map((q, idx) => ({
        question_id: q.id,
        selected_answer: currentAns[q.id] || '',
        response_time_seconds: currentTimers[idx] || 15.0,
      }));

      const result = await api.quizzes.submit(
        qz.id,
        formattedAnswers,
        Math.max(10, Math.round(Number(totalTime) || 10))
      );

      onFinish(result);
    } catch (err) {
      alert(err.message || 'Error submitting quiz');
      setSubmitting(false);
      submittingRef.current = false;
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem' }}>
        <div style={{ display: 'inline-block', width: 32, height: 32, border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Loading Adaptive Assessment...</p>
      </div>
    );
  }

  if (!quiz || !quiz.questions || quiz.questions.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
        <AlertCircle size={36} color="var(--danger)" style={{ margin: '0 auto 1rem' }} />
        <h3>No questions found in this assessment</h3>
        <button onClick={onCancel} className="btn btn-secondary" style={{ marginTop: '1rem' }}>Back</button>
      </div>
    );
  }

  const currentQ = quiz.questions[currentIndex];
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;
  const progressPercent = ((currentIndex + 1) / quiz.questions.length) * 100;

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Header Bar */}
      <div className="card" style={{ padding: '1.25rem 1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BrainCircuit size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>{quiz.title}</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Adaptive Calibration &bull; {quiz.difficulty}</p>
            </div>
          </div>

          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '0.4rem', 
            padding: '0.4rem 0.85rem', 
            background: timeRemaining < 120 ? 'var(--danger-light)' : 'var(--bg-main)', 
            borderRadius: 'var(--radius-full)',
            border: `1px solid ${timeRemaining < 120 ? '#fecaca' : 'var(--border-light)'}`,
            fontWeight: 700,
            color: timeRemaining < 120 ? '#dc2626' : 'var(--text-primary)',
            fontSize: '0.9rem'
          }}>
            <Clock size={16} />
            <span>{minutes}:{seconds < 10 ? `0${seconds}` : seconds}</span>
          </div>
        </div>

        {/* Progress bar */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
            <span>Question {currentIndex + 1} of {quiz.questions.length}</span>
            <span>{Math.round(progressPercent)}%</span>
          </div>
          <div className="progress-container" style={{ height: 6 }}>
            <div className="progress-bar progress-indigo" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>
      </div>

      {/* Question Card */}
      <div className="card" style={{ padding: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <span className={`badge ${currentQ.difficulty === 'Hard' ? 'badge-hard' : (currentQ.difficulty === 'Easy' ? 'badge-easy' : 'badge-medium')}`}>
            {currentQ.difficulty} Tier ({currentQ.points} pts)
          </span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Spent: {questionTimers[currentIndex] || 0}s
          </span>
        </div>

        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.5, marginBottom: '2rem' }}>
          {currentQ.text}
        </h2>

        {/* Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {currentQ.options?.map((option, idx) => {
            const isSelected = answers[currentQ.id] === option;
            const letter = String.fromCharCode(65 + idx);
            return (
              <div
                key={idx}
                onClick={() => handleSelectOption(currentQ.id, option)}
                style={{
                  padding: '1rem 1.25rem',
                  borderRadius: 'var(--radius-md)',
                  border: `2px solid ${isSelected ? 'var(--primary)' : 'var(--border-light)'}`,
                  background: isSelected ? 'var(--primary-light)' : '#ffffff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  transition: 'all 0.15s ease'
                }}
              >
                <div style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: isSelected ? 'var(--primary)' : 'var(--bg-main)',
                  color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  border: `1px solid ${isSelected ? 'var(--primary)' : 'var(--border-light)'}`
                }}>
                  {letter}
                </div>
                <span style={{ fontSize: '0.95rem', fontWeight: isSelected ? 600 : 500, color: 'var(--text-primary)' }}>
                  {option}
                </span>
              </div>
            );
          })}
        </div>

        {/* Footer Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2.5rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-light)' }}>
          <button
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0}
            className="btn btn-secondary btn-sm"
            style={{ gap: '0.4rem' }}
          >
            <ArrowLeft size={14} />
            <span>Previous</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button onClick={onCancel} className="btn btn-secondary btn-sm">
              Exit
            </button>

            {currentIndex < quiz.questions.length - 1 ? (
              <button
                onClick={() => setCurrentIndex((prev) => prev + 1)}
                className="btn btn-primary btn-sm"
                style={{ gap: '0.4rem' }}
              >
                <span>Next Question</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="btn btn-primary btn-sm"
                style={{ gap: '0.4rem' }}
              >
                <CheckCircle size={14} />
                <span>{submitting ? 'Submitting...' : 'Submit Assessment'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}
