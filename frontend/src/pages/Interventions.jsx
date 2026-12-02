import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  CheckCircle2, 
  RotateCw, 
  Brain, 
  ArrowRight, 
  ArrowLeft, 
  Sparkles,
  BookOpen,
  Compass,
  Check
} from 'lucide-react';
import { api } from '../services/api';
import confetti from 'canvas-confetti';

export default function Interventions({ onStartReassessment }) {
  const [interventions, setInterventions] = useState([]);
  const [selectedIntervention, setSelectedIntervention] = useState(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    loadInterventions();
  }, []);

  const loadInterventions = async () => {
    try {
      setLoading(true);
      const data = await api.interventions.getAll();
      setInterventions(data);
      if (data.length > 0) {
        setSelectedIntervention(data[0]);
      }
    } catch (err) {
      console.error('Failed to load interventions:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleResolve = async (interventionId) => {
    try {
      setResolving(true);
      await api.interventions.resolve(interventionId);
      confetti({ particleCount: 70, spread: 60 });
      await loadInterventions();
    } catch (err) {
      alert(err.message || 'Error resolving intervention');
    } finally {
      setResolving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem' }}>
        <div style={{ display: 'inline-block', width: 32, height: 32, border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Loading Personalized Interventions...</p>
      </div>
    );
  }

  const activeList = interventions.filter(i => !i.is_resolved);
  const resolvedList = interventions.filter(i => i.is_resolved);

  const flashcards = selectedIntervention?.content?.flashcards || [];
  const currentCard = flashcards[cardIndex] || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Header Banner */}
      <div className="card" style={{ 
        background: 'linear-gradient(135deg, #fff1f2 0%, #ffffff 100%)',
        border: '1px solid #fecaca',
        padding: '1.75rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <AlertTriangle size={26} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#991b1b' }}>
              Adaptive Struggle Hub & Remedial Interventions
            </h1>
            <p style={{ fontSize: '0.9rem', color: '#b91c1c', marginTop: '0.25rem' }}>
              When your response time surges or accuracy drops, the engine builds personalized flashcard sets to reconstruct foundational understanding.
            </p>
          </div>
        </div>
      </div>

      {interventions.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '4rem' }}>
          <CheckCircle2 size={48} color="#059669" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#065f46' }}>No Active Struggles Detected!</h2>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem', maxWidth: 500, margin: '0.5rem auto 1.5rem' }}>
            You are demonstrating strong conceptual accuracy across all active subjects. Keep practicing to maintain high mastery!
          </p>
        </div>
      ) : (
        <div className="grid-cols-3">
          
          {/* Left Column: Interventions List (1 col) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="card" style={{ padding: '1.25rem' }}>
              <h3 className="card-title" style={{ fontSize: '1rem', marginBottom: '1rem' }}>
                Active Interventions ({activeList.length})
              </h3>

              {activeList.length === 0 ? (
                <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)', textAlign: 'center', padding: '1rem 0' }}>
                  All interventions resolved! Great job.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {activeList.map((iv) => {
                    const isSelected = selectedIntervention?.id === iv.id;
                    return (
                      <div
                        key={iv.id}
                        onClick={() => {
                          setSelectedIntervention(iv);
                          setCardIndex(0);
                          setIsFlipped(false);
                        }}
                        style={{
                          padding: '0.85rem 1rem',
                          borderRadius: 'var(--radius-md)',
                          border: `2px solid ${isSelected ? 'var(--danger)' : 'var(--border-light)'}`,
                          background: isSelected ? 'var(--danger-light)' : 'var(--bg-main)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                          <span className="badge badge-hard" style={{ fontSize: '0.65rem' }}>Struggle</span>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            {new Date(iv.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <h4 style={{ fontSize: '0.925rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {iv.topic_title}
                        </h4>
                        <p style={{ fontSize: '0.775rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                          {iv.trigger_reason}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {resolvedList.length > 0 && (
                <>
                  <h3 className="card-title" style={{ fontSize: '1rem', margin: '1.5rem 0 0.75rem' }}>
                    Resolved ({resolvedList.length})
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {resolvedList.map((iv) => (
                      <div
                        key={iv.id}
                        onClick={() => {
                          setSelectedIntervention(iv);
                          setCardIndex(0);
                          setIsFlipped(false);
                        }}
                        style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-light)',
                          background: selectedIntervention?.id === iv.id ? 'var(--bg-card-subtle)' : '#ffffff',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          {iv.topic_title}
                        </span>
                        <CheckCircle2 size={16} color="#059669" />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right Column: Flashcard & Remedial Content (2 cols) */}
          <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {selectedIntervention && (
              <>
                {/* Remedial Summary Card */}
                <div className="card">
                  <div className="card-header">
                    <div>
                      <span className="badge badge-proficient">Remedial Brief</span>
                      <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '0.35rem' }}>
                        {selectedIntervention.topic_title}
                      </h2>
                    </div>

                    {!selectedIntervention.is_resolved ? (
                      <button
                        onClick={() => handleResolve(selectedIntervention.id)}
                        disabled={resolving}
                        className="btn btn-outline btn-sm"
                        style={{ gap: '0.4rem' }}
                      >
                        <Check size={14} />
                        <span>{resolving ? 'Updating...' : 'Mark Understood'}</span>
                      </button>
                    ) : (
                      <span className="badge badge-mastered">Resolved</span>
                    )}
                  </div>

                  <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
                    {selectedIntervention.content?.summary}
                  </p>

                  {/* Key Takeaways */}
                  {selectedIntervention.content?.key_takeaways && (
                    <div style={{ padding: '1rem', background: 'var(--bg-main)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)' }}>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                        Key Takeaways to Memorize:
                      </h4>
                      <ul style={{ paddingLeft: '1.25rem', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                        {selectedIntervention.content.key_takeaways.map((point, pIdx) => (
                          <li key={pIdx}>{point}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Interactive 3D Flashcard */}
                {currentCard && (
                  <div className="card" style={{ padding: '1.5rem' }}>
                    <div className="card-header" style={{ marginBottom: '1rem' }}>
                      <h3 className="card-title">Concept Flashcard</h3>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        Card {cardIndex + 1} of {flashcards.length}
                      </span>
                    </div>

                    <div 
                      className="flashcard-scene"
                      onClick={() => setIsFlipped(!isFlipped)}
                    >
                      <div className={`flashcard-card ${isFlipped ? 'is-flipped' : ''}`}>
                        {/* Front Face */}
                        <div className="flashcard-face flashcard-front">
                          <span className="badge badge-medium" style={{ position: 'absolute', top: '1.25rem', left: '1.25rem' }}>
                            Prompt / Question
                          </span>
                          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.5, maxWidth: 500 }}>
                            {currentCard.front}
                          </h3>
                          <div style={{ position: 'absolute', bottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                            <RotateCw size={14} />
                            <span>Click card to flip and reveal answer</span>
                          </div>
                        </div>

                        {/* Back Face */}
                        <div className="flashcard-face flashcard-back">
                          <span className="badge badge-mastered" style={{ position: 'absolute', top: '1.25rem', left: '1.25rem' }}>
                            Explanation & Insight
                          </span>
                          <p style={{ fontSize: '1.1rem', fontWeight: 500, lineHeight: 1.6, maxWidth: 550, whiteSpace: 'pre-line' }}>
                            {currentCard.back}
                          </p>
                          {currentCard.tip && (
                            <div style={{ marginTop: '1rem', fontSize: '0.85rem', color: '#cbd5e1', fontStyle: 'italic' }}>
                              💡 <strong>Tip:</strong> {currentCard.tip}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Flashcard Navigation */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1.5rem' }}>
                      <button
                        onClick={() => {
                          setCardIndex((prev) => Math.max(0, prev - 1));
                          setIsFlipped(false);
                        }}
                        disabled={cardIndex === 0}
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '0.4rem' }}
                      >
                        <ArrowLeft size={14} />
                        <span>Previous Card</span>
                      </button>

                      {/* Reassessment Quiz Launcher */}
                      {selectedIntervention.reassessment_quiz_id && (
                        <button
                          onClick={() => onStartReassessment(selectedIntervention.course_id, selectedIntervention.topic_id, selectedIntervention.reassessment_quiz_id)}
                          className="btn btn-primary btn-sm"
                          style={{ gap: '0.4rem' }}
                        >
                          <Compass size={14} />
                          <span>Take Reassessment Quiz</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          setCardIndex((prev) => Math.min(flashcards.length - 1, prev + 1));
                          setIsFlipped(false);
                        }}
                        disabled={cardIndex === flashcards.length - 1}
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '0.4rem' }}
                      >
                        <span>Next Card</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

        </div>
      )}

    </div>
  );
}

