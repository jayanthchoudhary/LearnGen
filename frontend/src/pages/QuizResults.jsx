import React, { useEffect } from 'react';
import { 
  Award, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ArrowRight, 
  AlertTriangle, 
  RotateCcw, 
  Sparkles,
  BookOpen
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function QuizResults({ result, onDone, onOpenInterventions, onRetake }) {
  useEffect(() => {
    if (result && result.percentage >= 75) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    }
  }, [result]);

  if (!result) return null;

  const isPassing = result.percentage >= 65;

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Score Hero Card */}
      <div className="card" style={{ 
        textAlign: 'center', 
        padding: '2.5rem',
        background: isPassing 
          ? 'linear-gradient(135deg, #ffffff 0%, #ecfdf5 100%)' 
          : 'linear-gradient(135deg, #ffffff 0%, #fff1f2 100%)',
        border: `1px solid ${isPassing ? '#a7f3d0' : '#fecaca'}`
      }}>
        <div style={{ 
          width: 64, height: 64, borderRadius: '50%', 
          background: isPassing ? '#d1fae5' : '#fee2e2',
          color: isPassing ? '#059669' : '#dc2626',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 1rem'
        }}>
          {isPassing ? <CheckCircle2 size={36} /> : <AlertTriangle size={36} />}
        </div>

        <span className={`badge ${isPassing ? 'badge-mastered' : 'badge-novice'}`} style={{ fontSize: '0.8rem', padding: '0.35rem 0.85rem' }}>
          {isPassing ? 'Proficiency Demonstrated' : 'Concepts Require Review'}
        </span>

        <h1 style={{ fontSize: '3rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0.5rem 0' }}>
          {result.percentage}%
        </h1>

        <p style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          You earned <strong>{result.score}</strong> out of <strong>{result.total_points}</strong> points in {result.total_time_seconds} seconds.
        </p>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <button onClick={onDone} className="btn btn-primary" style={{ gap: '0.4rem' }}>
            <span>Dashboard</span>
            <ArrowRight size={16} />
          </button>

          {result.struggle_detected && (
            <button onClick={onOpenInterventions} className="btn btn-danger" style={{ gap: '0.4rem' }}>
              <AlertTriangle size={16} />
              <span>Review Struggle Flashcards</span>
            </button>
          )}

          {onRetake && (
            <button onClick={onRetake} className="btn btn-secondary" style={{ gap: '0.4rem' }}>
              <RotateCcw size={16} />
              <span>Try Again</span>
            </button>
          )}
        </div>
      </div>

      {/* Struggle Intervention Notification Alert */}
      {result.struggle_detected && (
        <div style={{
          background: 'linear-gradient(135deg, #fff1f2 0%, #fee2e2 100%)',
          border: '1px solid #fecaca',
          borderRadius: 'var(--radius-lg)',
          padding: '1.25rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <AlertTriangle size={24} color="#dc2626" />
            <div>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#991b1b' }}>
                Personalized Intervention Triggered
              </h4>
              <p style={{ fontSize: '0.8rem', color: '#b91c1c' }}>
                The adaptive engine noticed repeated errors and generated targeted review flashcards to reinforce core concepts.
              </p>
            </div>
          </div>
          <button onClick={onOpenInterventions} className="btn btn-danger btn-sm" style={{ whiteSpace: 'nowrap' }}>
            View Flashcards
          </button>
        </div>
      )}

      {/* Calibrated Topic Mastery Updates */}
      {result.mastery_updates && result.mastery_updates.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Updated Topic Mastery Levels</h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Recalibrated in Real Time</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {result.mastery_updates.map((mu, i) => (
              <div 
                key={i}
                style={{
                  padding: '0.85rem 1.15rem',
                  background: 'var(--bg-main)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 700 }}>{mu.topic_title}</h4>
                  <span className={`badge badge-${mu.status}`} style={{ marginTop: '0.25rem' }}>
                    {mu.status}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div className="progress-container" style={{ width: 120, height: 6 }}>
                    <div 
                      className="progress-bar progress-indigo" 
                      style={{ width: `${mu.mastery_score}%` }} 
                    />
                  </div>
                  <span style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)' }}>
                    {mu.mastery_score}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Question by Question Detailed Review */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Detailed Question Review</h3>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {result.scores?.length || 0} Questions Answered
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {result.scores?.map((sc, idx) => (
            <div 
              key={idx}
              style={{
                padding: '1.25rem',
                borderRadius: 'var(--radius-md)',
                border: `1px solid ${sc.is_correct ? '#a7f3d0' : '#fecaca'}`,
                background: sc.is_correct ? '#fcfdfd' : '#fffbfa'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {sc.is_correct ? (
                    <CheckCircle2 size={20} color="#059669" />
                  ) : (
                    <XCircle size={20} color="#dc2626" />
                  )}
                  <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {idx + 1}. {sc.question_text}
                  </h4>
                </div>

                <span style={{ 
                  fontSize: '0.75rem', fontWeight: 700, padding: '0.2rem 0.5rem', 
                  borderRadius: 6, background: sc.is_correct ? '#d1fae5' : '#fee2e2', 
                  color: sc.is_correct ? '#065f46' : '#991b1b',
                  whiteSpace: 'nowrap'
                }}>
                  {sc.points_awarded} pts &bull; {Math.round(sc.response_time_seconds)}s
                </span>
              </div>

              {/* Answers */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.9rem', marginBottom: '0.75rem' }}>
                <div style={{ color: sc.is_correct ? '#059669' : '#dc2626', fontWeight: 600 }}>
                  Your Choice: {sc.selected_answer || '(No answer provided)'}
                </div>
                {!sc.is_correct && (
                  <div style={{ color: '#059669', fontWeight: 600 }}>
                    Correct Answer: {sc.correct_answer}
                  </div>
                )}
              </div>

              {/* Explanation */}
              {sc.explanation && (
                <div style={{ 
                  padding: '0.75rem 1rem', 
                  background: 'var(--bg-main)', 
                  borderRadius: 'var(--radius-sm)', 
                  borderLeft: '3px solid var(--primary)',
                  fontSize: '0.85rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.45
                }}>
                  <strong>Explanation:</strong> {sc.explanation}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}

