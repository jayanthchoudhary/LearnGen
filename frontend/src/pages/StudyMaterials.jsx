/**
 * StudyMaterials.jsx
 * ------------------
 * Coursera / Oracle-Academy style study materials viewer.
 *
 * Layout:
 *   ┌──────────────────────────────────────────────────────────┐
 *   │  Topbar: course name • overall progress bar              │
 *   ├──────────────┬───────────────────────────────────────────┤
 *   │  Left panel  │  Right panel                             │
 *   │  Topic list  │  PDF viewer (Blob URL / iframe)          │
 *   │  + material  │  + page tracker                          │
 *   │    list      │  + "Mark Complete" button                │
 *   │              │  + "Take Quiz" (locked until complete)   │
 *   └──────────────┴───────────────────────────────────────────┘
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle,
  Lock,
  Unlock,
  FileText,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Clock,
  Award,
  Play,
  RefreshCw,
  AlertCircle,
  Download,
  ExternalLink,
} from 'lucide-react';
import { api } from '../services/api';

/* ------------------------------------------------------------------ */
/*  Small helpers                                                       */
/* ------------------------------------------------------------------ */

function ProgressRing({ pct, size = 48, stroke = 5 }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke="#10b981" strokeWidth={stroke}
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.4s ease' }}
      />
      <text
        x={size / 2} y={size / 2}
        textAnchor="middle" dominantBaseline="central"
        style={{ transform: 'rotate(90deg)', transformOrigin: 'center', fontSize: '11px', fontWeight: 700, fill: '#0f172a' }}
      >
        {Math.round(pct)}%
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                      */
/* ------------------------------------------------------------------ */

export default function StudyMaterials({ courseId, onBack, onStartQuiz, onAskTutor }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Which topic is expanded in the left sidebar
  const [expandedTopicId, setExpandedTopicId] = useState(null);
  // Which document is currently open in the PDF viewer
  const [activeDoc, setActiveDoc] = useState(null);
  // Marking complete
  const [completing, setCompleting] = useState(false);
  const [completeMsg, setCompleteMsg] = useState('');

  // In-memory PDF Blob state (eliminates browser credential/cookie iframe issues)
  const [blobUrl, setBlobUrl] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');

  /* ---- fetch course materials ---- */
  const load = useCallback(async () => {
    if (!courseId) {
      setError('No course selected.');
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await api.studyMaterials.getCourse(courseId);
      setData(res);
      // Auto-expand first topic that has materials and auto-select its first document
      const first = res.topics.find((t) => t.material_count > 0);
      if (first) {
        setExpandedTopicId((prev) => (prev !== null ? prev : first.id));
        setActiveDoc((prev) => {
          if (prev) return prev;
          if (first.materials.length > 0) {
            return { ...first.materials[0], topicId: first.id };
          }
          return null;
        });
      } else if (res.general_materials.length > 0) {
        setExpandedTopicId('general');
        setActiveDoc((prev) => prev || { ...res.general_materials[0], topicId: null });
      }
    } catch (err) {
      console.error('Failed to load study materials:', err);
      setError(err.message || 'Failed to load study materials.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => { load(); }, [load]);

  /* ---- derive active-doc's quiz unlock state from fresh data ---- */
  const resolvedActiveDoc = (() => {
    if (!activeDoc || !data) return activeDoc;
    for (const t of data.topics) {
      const found = t.materials.find((m) => m.id === activeDoc.id);
      if (found) return { ...found, topicId: t.id };
    }
    const gen = data.general_materials.find((m) => m.id === activeDoc.id);
    if (gen) return gen;
    return activeDoc;
  })();

  /* ---- Fetch PDF Blob with Bearer Authentication for in-browser rendering ---- */
  useEffect(() => {
    let currentObjectUrl = null;
    let isCancelled = false;

    if (!resolvedActiveDoc || !courseId) {
      setBlobUrl(null);
      setPdfLoading(false);
      setPdfError('');
      return;
    }

    const loadBlob = async () => {
      setPdfLoading(true);
      setPdfError('');
      try {
        const blob = await api.studyMaterials.fetchPdfBlob(courseId, resolvedActiveDoc.id);
        if (isCancelled) return;
        const url = URL.createObjectURL(blob);
        currentObjectUrl = url;
        setBlobUrl(url);
      } catch (err) {
        if (!isCancelled) {
          console.error('PDF fetch failed:', err);
          setPdfError(err.message || 'Could not load PDF document.');
        }
      } finally {
        if (!isCancelled) {
          setPdfLoading(false);
        }
      }
    };

    loadBlob();

    return () => {
      isCancelled = true;
      if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl);
      }
    };
  }, [resolvedActiveDoc?.id, courseId]);

  /* ---- open a document ---- */
  const openDoc = (doc, topicId) => {
    setActiveDoc({ ...doc, topicId });
    setCompleteMsg('');
  };

  /* ---- mark complete ---- */
  const handleMarkComplete = async () => {
    if (!resolvedActiveDoc) return;
    try {
      setCompleting(true);
      const res = await api.studyMaterials.markComplete(courseId, resolvedActiveDoc.id);
      setCompleteMsg(res.message || 'Marked material as complete! Topic quiz is now unlocked.');
      // Refresh data to update locks / progress
      await load();
      // Update active doc state
      setActiveDoc((prev) => ({
        ...prev,
        is_completed: true,
        quiz_unlocked: true,
        completion_percentage: 100,
      }));
    } catch (err) {
      setCompleteMsg('Error: ' + err.message);
    } finally {
      setCompleting(false);
    }
  };

  /* ================================================================ */
  /*  Render                                                          */
  /* ================================================================ */

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '5rem' }}>
        <div style={{ display: 'inline-block', width: 36, height: 36, border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Loading study materials…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3.5rem 2rem', maxWidth: 600, margin: '2rem auto' }}>
        <AlertCircle size={40} color="var(--danger)" style={{ margin: '0 auto 1rem' }} />
        <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>Unable to Load Study Materials</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
          {error}
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem' }}>
          <button onClick={load} className="btn btn-primary" style={{ gap: '0.4rem' }}>
            <RefreshCw size={14} /> Retry
          </button>
          <button onClick={onBack} className="btn btn-secondary">
            Back to Courses
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const allTopics = data.topics;
  const hasGeneral = data.general_materials && data.general_materials.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0, minHeight: '80vh' }}>

      {/* ── Top Navigation Bar ── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '1rem 1.5rem', background: '#ffffff',
        borderBottom: '1px solid var(--border-light)', borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
        flexWrap: 'wrap', gap: '0.75rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button onClick={onBack} className="btn btn-secondary btn-sm" style={{ gap: '0.4rem' }}>
            <ArrowLeft size={14} /> Back to Course
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="badge badge-proficient" style={{ fontSize: '0.7rem' }}>{data.course_code}</span>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                {data.course_title}
              </h2>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              Study Material Reader &bull; Coursera / Oracle Academy Mode &bull; Read & Complete to Unlock Quizzes
            </div>
          </div>
        </div>

        {/* Overall progress ring */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>COURSE PROGRESS</div>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#10b981' }}>
              {data.completed_materials} of {data.total_materials} completed
            </div>
          </div>
          <ProgressRing pct={data.overall_completion_percentage} size={44} stroke={4} />
        </div>
      </div>

      {/* ── Main Two-Column Layout ── */}
      <div style={{ display: 'flex', flex: 1, background: '#f8fafc', borderRadius: '0 0 var(--radius-lg) var(--radius-lg)', overflow: 'hidden' }}>

        {/* ── Left Sidebar: Curriculum Topics & Study Materials ── */}
        <div style={{
          width: 320, minWidth: 280, maxWidth: 360,
          borderRight: '1px solid var(--border-light)',
          background: '#ffffff', overflowY: 'auto', display: 'flex', flexDirection: 'column'
        }}>
          <div style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid var(--border-light)', background: '#f8fafc' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
              Course Content & Syllabus
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
              {allTopics.length} topics &bull; {data.total_materials} study documents
            </div>
          </div>

          {allTopics.map((topic, idx) => {
            const expanded = expandedTopicId === topic.id;
            return (
              <div key={topic.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                {/* Topic Header Toggle */}
                <button
                  onClick={() => setExpandedTopicId(expanded ? null : topic.id)}
                  style={{
                    width: '100%', textAlign: 'left', padding: '0.85rem 1.25rem',
                    background: expanded ? 'var(--primary-light)' : 'transparent',
                    border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem'
                  }}
                >
                  <div style={{
                    width: 24, height: 24, borderRadius: '50%',
                    background: topic.topic_completed ? '#10b981' : (expanded ? 'var(--primary)' : '#e2e8f0'),
                    color: topic.topic_completed || expanded ? '#ffffff' : '#64748b',
                    fontSize: '0.75rem', fontWeight: 700,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                  }}>
                    {topic.topic_completed ? '✓' : idx + 1}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {topic.title}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                      {topic.material_count} {topic.material_count === 1 ? 'material' : 'materials'}
                      {topic.material_count > 0 && ` · ${topic.topic_completion_percentage}%`}
                    </div>
                  </div>
                  {expanded ? <ChevronDown size={16} color="var(--primary)" /> : <ChevronRight size={16} color="var(--text-muted)" />}
                </button>

                {/* Topic Materials List */}
                {expanded && (
                  <div style={{ background: '#fafafa' }}>
                    {topic.materials.length === 0 ? (
                      <div style={{ padding: '0.75rem 1.25rem 0.75rem 3rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        No PDFs uploaded for this topic yet.
                      </div>
                    ) : (
                      topic.materials.map((mat) => {
                        const isActive = resolvedActiveDoc?.id === mat.id;
                        return (
                          <button
                            key={mat.id}
                            onClick={() => openDoc(mat, topic.id)}
                            style={{
                              width: '100%', textAlign: 'left', padding: '0.65rem 1.25rem 0.65rem 2.5rem',
                              border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.65rem',
                              background: isActive ? '#eef2ff' : 'transparent',
                              borderLeft: isActive ? '3px solid var(--primary)' : '3px solid transparent',
                              transition: 'background 0.15s'
                            }}
                          >
                            {mat.is_completed ? (
                              <CheckCircle size={15} color="#10b981" style={{ flexShrink: 0 }} />
                            ) : isActive ? (
                              <BookOpen size={15} color="var(--primary)" style={{ flexShrink: 0 }} />
                            ) : (
                              <FileText size={15} color="#94a3b8" style={{ flexShrink: 0 }} />
                            )}
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{
                                fontSize: '0.8rem',
                                fontWeight: isActive ? 700 : 500,
                                color: isActive ? 'var(--primary)' : 'var(--text-primary)',
                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                              }}>
                                {mat.file_name}
                              </div>
                              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                                {mat.is_completed ? '✓ Completed' : `${mat.completion_percentage}% read`}
                                {' · '}{Math.round(mat.file_size / 1024)} KB
                              </div>
                            </div>
                            {/* Clear indicator: Document is ALWAYS accessible to read */}
                            {mat.is_completed ? (
                              <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: 'var(--radius-full)', background: '#ecfdf5', color: '#059669', fontWeight: 700 }}>
                                Done
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: 'var(--radius-full)', background: isActive ? 'rgba(79, 70, 229, 0.1)' : '#f1f5f9', color: isActive ? 'var(--primary)' : '#64748b', fontWeight: 600 }}>
                                {isActive ? 'Reading' : 'Read'}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}

                    {/* Quiz access row: Clearly labeled that QUIZ is gated by completing materials */}
                    {topic.material_count > 0 && (
                      <div style={{ padding: '0.5rem 1.25rem 0.65rem 2.5rem' }}>
                        <button
                          onClick={() => topic.quiz_unlocked && onStartQuiz(courseId, topic.id)}
                          disabled={!topic.quiz_unlocked}
                          style={{
                            width: '100%',
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            padding: '0.45rem 0.75rem', borderRadius: 'var(--radius-sm)',
                            border: `1px solid ${topic.quiz_unlocked ? '#10b981' : '#e2e8f0'}`,
                            background: topic.quiz_unlocked ? '#ecfdf5' : '#f8fafc',
                            color: topic.quiz_unlocked ? '#065f46' : '#64748b',
                            fontSize: '0.75rem', fontWeight: 700,
                            cursor: topic.quiz_unlocked ? 'pointer' : 'not-allowed',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            {topic.quiz_unlocked ? (
                              <Sparkles size={14} color="#10b981" />
                            ) : (
                              <Lock size={13} color="#94a3b8" />
                            )}
                            <span>{topic.quiz_unlocked ? 'Topic Quiz Unlocked' : 'Topic Quiz Gated'}</span>
                          </div>
                          <span style={{ fontSize: '0.68rem', fontWeight: 600, color: topic.quiz_unlocked ? '#059669' : '#94a3b8' }}>
                            {topic.quiz_unlocked ? 'Take Quiz ➜' : 'Read to Unlock'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* General course materials (not tied to a specific topic) */}
          {hasGeneral && (
            <div style={{ borderBottom: '1px solid var(--border-light)' }}>
              <button
                onClick={() => setExpandedTopicId(expandedTopicId === 'general' ? null : 'general')}
                style={{
                  width: '100%', textAlign: 'left', padding: '0.9rem 1.25rem',
                  background: expandedTopicId === 'general' ? 'var(--primary-light)' : 'transparent',
                  border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.65rem'
                }}
              >
                <BookOpen size={16} color={expandedTopicId === 'general' ? 'var(--primary)' : '#94a3b8'} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    General Course Materials
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                    {data.general_materials.length} documents
                  </div>
                </div>
                {expandedTopicId === 'general' ? <ChevronDown size={15} color="var(--primary)" /> : <ChevronRight size={15} color="var(--text-muted)" />}
              </button>

              {expandedTopicId === 'general' && (
                <div style={{ background: '#fafafa' }}>
                  {data.general_materials.map((mat) => {
                    const isActive = resolvedActiveDoc?.id === mat.id;
                    return (
                      <button
                        key={mat.id}
                        onClick={() => openDoc(mat, null)}
                        style={{
                          width: '100%', textAlign: 'left', padding: '0.65rem 1.25rem 0.65rem 2.5rem',
                          border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.65rem',
                          background: isActive ? '#eef2ff' : 'transparent',
                          borderLeft: isActive ? '3px solid var(--primary)' : '3px solid transparent',
                        }}
                      >
                        {mat.is_completed ? (
                          <CheckCircle size={15} color="#10b981" style={{ flexShrink: 0 }} />
                        ) : (
                          <FileText size={15} color={isActive ? 'var(--primary)' : '#94a3b8'} style={{ flexShrink: 0 }} />
                        )}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '0.8rem', fontWeight: isActive ? 700 : 500, color: isActive ? 'var(--primary)' : 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {mat.file_name}
                          </div>
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                            {mat.is_completed ? '✓ Completed' : `${mat.completion_percentage}% read`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Right Panel: PDF Viewer and Reader Controls ── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#f8fafc', minWidth: 0 }}>
          {!resolvedActiveDoc ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem', textAlign: 'center' }}>
              <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                <BookOpen size={36} color="var(--primary)" />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                Select a Study Document
              </h3>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', maxWidth: 420 }}>
                Choose a topic from the left sidebar to open its curriculum study guide, lecture notes, or PDF material.
              </p>
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              {/* PDF Header Toolbar */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0.75rem 1.5rem', background: '#ffffff',
                borderBottom: '1px solid var(--border-light)', flexWrap: 'wrap', gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                  <FileText size={20} color="#ef4444" style={{ flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.925rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 360 }}>
                      {resolvedActiveDoc.file_name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {Math.round(resolvedActiveDoc.file_size / 1024)} KB
                      {resolvedActiveDoc.chunks_count > 0 && ` · ${resolvedActiveDoc.chunks_count} AI Chunks Indexed`}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {/* Status Badge */}
                  {resolvedActiveDoc.is_completed ? (
                    <span style={{
                      display: 'flex', alignItems: 'center', gap: '0.35rem',
                      padding: '0.3rem 0.75rem', borderRadius: 'var(--radius-full)',
                      background: '#ecfdf5', color: '#065f46', fontSize: '0.75rem', fontWeight: 700
                    }}>
                      <CheckCircle size={13} /> Completed
                    </span>
                  ) : (
                    <span style={{
                      display: 'flex', alignItems: 'center', gap: '0.35rem',
                      padding: '0.3rem 0.75rem', borderRadius: 'var(--radius-full)',
                      background: '#eff6ff', color: '#1d4ed8', fontSize: '0.75rem', fontWeight: 700
                    }}>
                      <Clock size={13} /> Reading
                    </span>
                  )}

                  {/* Mark Complete Button */}
                  {!resolvedActiveDoc.is_completed ? (
                    <button
                      onClick={handleMarkComplete}
                      disabled={completing}
                      className="btn btn-primary btn-sm"
                      style={{ gap: '0.4rem', fontWeight: 700 }}
                    >
                      {completing ? <RefreshCw size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <CheckCircle size={13} />}
                      <span>{completing ? 'Completing…' : 'Mark Complete & Unlock Quiz'}</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => onStartQuiz && onStartQuiz(courseId, resolvedActiveDoc.topicId)}
                      className="btn btn-primary btn-sm"
                      style={{ gap: '0.4rem', fontWeight: 700, background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', borderColor: '#059669' }}
                    >
                      <Sparkles size={13} />
                      <span>Take Topic Quiz</span>
                    </button>
                  )}

                  {/* Ask AI Tutor */}
                  {onAskTutor && (
                    <button
                      onClick={() => onAskTutor(courseId, resolvedActiveDoc.topicId)}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: '0.35rem' }}
                    >
                      Ask AI Tutor
                    </button>
                  )}

                  {/* Direct New Tab / Download Link (Authenticated with Token query) */}
                  <a
                    href={api.studyMaterials.servePdf(courseId, resolvedActiveDoc.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                    title="Open PDF in new tab"
                    style={{ gap: '0.3rem', display: 'flex', alignItems: 'center' }}
                  >
                    <ExternalLink size={13} />
                  </a>
                  <a
                    href={api.studyMaterials.servePdf(courseId, resolvedActiveDoc.id)}
                    download={resolvedActiveDoc.file_name}
                    className="btn btn-secondary btn-sm"
                    title="Download PDF"
                    style={{ gap: '0.3rem', display: 'flex', alignItems: 'center' }}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Download size={13} />
                  </a>
                </div>
              </div>

              {/* Completion Notification Banner */}
              {completeMsg && (
                <div style={{
                  margin: '0.75rem 1.5rem 0', padding: '0.75rem 1rem',
                  background: '#ecfdf5', border: '1px solid #a7f3d0',
                  borderRadius: 'var(--radius-md)', color: '#065f46',
                  fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem'
                }}>
                  <Award size={16} color="#10b981" />
                  <span>{completeMsg}</span>
                </div>
              )}

              {/* Quiz-unlocked banner if already completed */}
              {resolvedActiveDoc.is_completed && !completeMsg && (
                <div style={{
                  margin: '0.5rem 1.5rem 0',
                  padding: '0.65rem 1rem',
                  background: 'linear-gradient(135deg, #eef2ff, #f5f3ff)',
                  border: '1px solid #c7d2fe', borderRadius: 'var(--radius-md)',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Unlock size={16} color="var(--primary)" />
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)' }}>
                      Quiz Unlocked! You have verified completion of this study material.
                    </span>
                  </div>
                  <button
                    onClick={() => onStartQuiz && onStartQuiz(courseId, resolvedActiveDoc.topicId)}
                    className="btn btn-primary btn-sm"
                    style={{ gap: '0.35rem' }}
                  >
                    <Sparkles size={13} /> Start Quiz Now
                  </button>
                </div>
              )}

              {/* ── PDF Container: Blob URL in an iframe (Clean, Robust, 100% Reliable) ── */}
              <div style={{ flex: 1, padding: '1rem 1.5rem', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                {pdfLoading ? (
                  <div style={{
                    flex: 1, minHeight: 620,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    background: '#ffffff', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)'
                  }}>
                    <div style={{ width: 36, height: 36, border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                    <p style={{ marginTop: '1rem', fontWeight: 600, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                      Loading educational PDF reader…
                    </p>
                  </div>
                ) : pdfError ? (
                  <div className="card" style={{
                    flex: 1, minHeight: 400,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    textAlign: 'center', padding: '2.5rem'
                  }}>
                    <AlertCircle size={40} color="var(--danger)" style={{ marginBottom: '1rem' }} />
                    <h4 style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: '0.5rem' }}>Unable to preview PDF directly</h4>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', maxWidth: 440, marginBottom: '1.5rem', lineHeight: 1.5 }}>
                      {pdfError}
                    </p>
                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                      <a
                        href={api.studyMaterials.servePdf(courseId, resolvedActiveDoc.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-primary btn-sm"
                        style={{ gap: '0.4rem' }}
                      >
                        <ExternalLink size={14} /> Open in New Window
                      </a>
                      <button
                        onClick={() => setActiveDoc({ ...resolvedActiveDoc })}
                        className="btn btn-secondary btn-sm"
                      >
                        Retry Preview
                      </button>
                    </div>
                  </div>
                ) : blobUrl ? (
                  <iframe
                    key={resolvedActiveDoc.id}
                    src={`${blobUrl}#toolbar=1&navpanes=1&scrollbar=1`}
                    title={resolvedActiveDoc.file_name}
                    style={{
                      width: '100%',
                      height: '100%',
                      minHeight: 650,
                      flex: 1,
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-light)',
                      background: '#525659',
                      display: 'block'
                    }}
                  />
                ) : null}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.5rem', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  <span>Interactive Reader &bull; LearnGen Verified Curriculum</span>
                  <a
                    href={api.studyMaterials.servePdf(courseId, resolvedActiveDoc.id)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontWeight: 600 }}
                  >
                    Open in separate tab <ExternalLink size={11} />
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
