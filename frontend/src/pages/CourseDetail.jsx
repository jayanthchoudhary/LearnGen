import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Upload, 
  FileText, 
  BrainCircuit, 
  Compass, 
  CheckCircle, 
  Clock, 
  Sparkles, 
  Bot, 
  BookOpen, 
  AlertCircle,
  BookMarked,
  PlusCircle,
  X,
  School,
  Check,
  HelpCircle,
  Play
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function CourseDetail({ 
  courseId, 
  onBack, 
  onStartQuiz, 
  onStartDiagnostic, 
  onAskTutor, 
  onOpenStudyMaterials 
}) {
  const { user } = useAuth();
  const isInstructor = user?.role === 'instructor' || user?.role === 'admin';

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedTopicId, setSelectedTopicId] = useState('');

  // AI Quiz Generation State
  const [genDifficulty, setGenDifficulty] = useState('Adaptive');
  const [genQuestions, setGenQuestions] = useState(5);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  // Instructor Add Topic State
  const [showAddTopicModal, setShowAddTopicModal] = useState(false);
  const [newTopic, setNewTopic] = useState({
    title: '',
    description: '',
    estimated_minutes: 30,
    key_concepts_str: ''
  });
  const [savingTopic, setSavingTopic] = useState(false);
  const [topicError, setTopicError] = useState('');

  // Instructor Create Custom Quiz State
  const [showCreateQuizModal, setShowCreateQuizModal] = useState(false);
  const [customQuizTopicId, setCustomQuizTopicId] = useState('');
  const [customQuizTitle, setCustomQuizTitle] = useState('');
  const [customQuizDesc, setCustomQuizDesc] = useState('');
  const [customQuizDiff, setCustomQuizDiff] = useState('Medium');
  const [customQuizTime, setCustomQuizTime] = useState(15);
  const [quizQuestions, setQuizQuestions] = useState([
    {
      text: '',
      options: ['', '', '', ''],
      correct_answer: '',
      explanation: '',
      points: 10
    }
  ]);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [quizError, setQuizError] = useState('');
  const [quizSuccess, setQuizSuccess] = useState('');

  useEffect(() => {
    loadDetail();
  }, [courseId]);

  const loadDetail = async () => {
    try {
      setLoading(true);
      const data = await api.courses.getDetail(courseId);
      setCourse(data);
    } catch (err) {
      console.error('Failed to load course details:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePdfUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    try {
      setUploading(true);
      setUploadSuccess('');
      const res = await api.courses.uploadPdf(
        courseId, 
        selectedFile, 
        selectedTopicId ? parseInt(selectedTopicId) : null
      );
      setUploadSuccess(`Indexed "${res.file_name}" into ChromaDB with ${res.chunks_indexed} semantic chunks.`);
      setSelectedFile(null);
      await loadDetail();
    } catch (err) {
      alert(err.message || 'Error processing PDF document');
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateAIQuiz = async (topicId = null) => {
    try {
      setGeneratingQuiz(true);
      const quiz = await api.quizzes.generateAI(courseId, topicId, genDifficulty, genQuestions);
      onStartQuiz(courseId, topicId, quiz.id);
    } catch (err) {
      alert(err.message || 'Quiz generation failed');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleAddTopic = async (e) => {
    e.preventDefault();
    setTopicError('');
    if (!newTopic.title.trim()) {
      setTopicError('Topic title is required.');
      return;
    }

    try {
      setSavingTopic(true);
      const keyConcepts = newTopic.key_concepts_str
        ? newTopic.key_concepts_str.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      await api.courses.createTopic(courseId, {
        title: newTopic.title.trim(),
        description: newTopic.description.trim() || null,
        estimated_minutes: parseInt(newTopic.estimated_minutes) || 30,
        key_concepts: keyConcepts
      });

      setShowAddTopicModal(false);
      setNewTopic({ title: '', description: '', estimated_minutes: 30, key_concepts_str: '' });
      await loadDetail();
    } catch (err) {
      setTopicError(err.message || 'Failed to create topic');
    } finally {
      setSavingTopic(false);
    }
  };

  const handleAddQuestionField = () => {
    setQuizQuestions([
      ...quizQuestions,
      {
        text: '',
        options: ['', '', '', ''],
        correct_answer: '',
        explanation: '',
        points: 10
      }
    ]);
  };

  const handleRemoveQuestionField = (idx) => {
    if (quizQuestions.length <= 1) return;
    setQuizQuestions(quizQuestions.filter((_, i) => i !== idx));
  };

  const handleQuestionChange = (idx, field, value) => {
    const updated = [...quizQuestions];
    updated[idx][field] = value;
    setQuizQuestions(updated);
  };

  const handleOptionChange = (qIdx, optIdx, value) => {
    const updated = [...quizQuestions];
    updated[qIdx].options[optIdx] = value;
    setQuizQuestions(updated);
  };

  const handleCreateCustomQuiz = async (e) => {
    e.preventDefault();
    setQuizError('');
    setQuizSuccess('');

    if (!customQuizTitle.trim()) {
      setQuizError('Quiz title is required.');
      return;
    }

    // Validate each question
    for (let i = 0; i < quizQuestions.length; i++) {
      const q = quizQuestions[i];
      if (!q.text.trim()) {
        setQuizError(`Question #${i + 1} text is required.`);
        return;
      }
      const filledOpts = q.options.filter((o) => o.trim());
      if (filledOpts.length < 2) {
        setQuizError(`Question #${i + 1} must have at least 2 options.`);
        return;
      }
      if (!q.correct_answer.trim()) {
        setQuizError(`Question #${i + 1} must have a selected correct answer.`);
        return;
      }
    }

    try {
      setSavingQuiz(true);
      const payload = {
        course_id: courseId,
        topic_id: customQuizTopicId ? parseInt(customQuizTopicId) : null,
        title: customQuizTitle.trim(),
        description: customQuizDesc.trim() || null,
        difficulty: customQuizDiff,
        time_limit_minutes: parseInt(customQuizTime) || 15,
        questions: quizQuestions.map((q) => ({
          text: q.text.trim(),
          options: q.options.map((o) => o.trim()).filter(Boolean),
          correct_answer: q.correct_answer.trim(),
          explanation: q.explanation.trim() || null,
          difficulty: customQuizDiff,
          points: parseInt(q.points) || 10
        }))
      };

      const createdQuiz = await api.quizzes.createCustom(payload);
      setQuizSuccess(`Quiz "${createdQuiz.title}" with ${createdQuiz.total_questions} questions published successfully!`);
      setTimeout(() => {
        setShowCreateQuizModal(false);
        setQuizSuccess('');
        setCustomQuizTitle('');
        setCustomQuizDesc('');
        setQuizQuestions([
          { text: '', options: ['', '', '', ''], correct_answer: '', explanation: '', points: 10 }
        ]);
      }, 1500);
    } catch (err) {
      setQuizError(err.message || 'Failed to create quiz');
    } finally {
      setSavingQuiz(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem' }}>
        <div style={{ display: 'inline-block', width: 32, height: 32, border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Loading course syllabus and RAG documents...</p>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
        <AlertCircle size={36} color="var(--danger)" style={{ margin: '0 auto 1rem' }} />
        <h3>Course not found</h3>
        <button onClick={onBack} className="btn btn-secondary" style={{ marginTop: '1rem' }}>
          Back to Courses
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Top Navigation */}
      <div>
        <button 
          onClick={onBack}
          className="btn btn-secondary btn-sm"
          style={{ gap: '0.4rem', marginBottom: '1rem' }}
        >
          <ArrowLeft size={14} />
          <span>Back to Catalog</span>
        </button>
      </div>

      {/* Course Hero Banner */}
      <div className="card" style={{ 
        background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)', 
        border: '1px solid var(--border-light)',
        padding: '2rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 280 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <span className="badge badge-proficient" style={{ fontSize: '0.8rem' }}>{course.code}</span>
              <span className="badge badge-medium">{course.category}</span>
              <span className="badge badge-easy">{course.difficulty_level}</span>
              {isInstructor && (
                <span className="badge" style={{ background: '#7c3aed', color: '#ffffff', fontSize: '0.75rem', fontWeight: 700 }}>
                  Educator Mode
                </span>
              )}
            </div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.75rem' }}>
              {course.title}
            </h1>
            <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: 800 }}>
              {course.description}
            </p>
          </div>

          <div style={{ 
            background: '#ffffff', 
            border: '1px solid var(--border-light)', 
            borderRadius: 'var(--radius-lg)', 
            padding: '1.25rem 1.75rem',
            textAlign: 'center',
            boxShadow: 'var(--shadow-sm)',
            minWidth: 200
          }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              {isInstructor ? 'COHORT AVG MASTERY' : 'COURSE MASTERY'}
            </span>
            <div style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--primary)', margin: '0.25rem 0' }}>
              {course.average_mastery}%
            </div>
            <div className="progress-container" style={{ width: 140, margin: '0 auto 0.5rem' }}>
              <div 
                className="progress-bar progress-emerald" 
                style={{ width: `${course.average_mastery}%` }} 
              />
            </div>
            <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>Adaptive Scored</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
          
          {/* Study Materials Shortcut */}
          {onOpenStudyMaterials && (
            <button
              onClick={() => onOpenStudyMaterials(course.id)}
              className="btn btn-secondary"
              style={{ gap: '0.5rem' }}
            >
              <BookMarked size={16} color="#10b981" />
              <span>Study Materials (PDFs)</span>
            </button>
          )}

          {/* Instructor Management Actions */}
          {isInstructor ? (
            <>
              <button
                onClick={() => setShowAddTopicModal(true)}
                className="btn btn-primary"
                style={{ gap: '0.5rem' }}
              >
                <PlusCircle size={16} />
                <span>Add Syllabus Topic</span>
              </button>

              <button
                onClick={() => {
                  setCustomQuizTopicId('');
                  setShowCreateQuizModal(true);
                }}
                className="btn btn-secondary"
                style={{ gap: '0.5rem' }}
              >
                <HelpCircle size={16} color="#7c3aed" />
                <span>Create Custom Quiz</span>
              </button>
            </>
          ) : (
            /* Student Only: Diagnostic Exam */
            <button 
              onClick={() => onStartDiagnostic(course.id)}
              className="btn btn-primary"
              style={{ gap: '0.5rem' }}
            >
              <Compass size={16} />
              <span>Take Diagnostic Placement</span>
            </button>
          )}

          {/* AI Quiz Generator */}
          <button 
            onClick={() => handleGenerateAIQuiz()}
            disabled={generatingQuiz}
            className="btn btn-secondary"
            style={{ gap: '0.5rem' }}
          >
            <Sparkles size={16} color="#7c3aed" />
            <span>{generatingQuiz ? 'Generating...' : 'AI Generated Adaptive Quiz'}</span>
          </button>

          {/* AI Tutor Chat */}
          <button 
            onClick={() => onAskTutor(course.id)}
            className="btn btn-secondary"
            style={{ gap: '0.5rem' }}
          >
            <Bot size={16} color="var(--primary)" />
            <span>AI Tutor Chat</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Layout: Syllabus Topics vs RAG PDF Management */}
      <div className="grid-cols-3">
        {/* Left: Syllabus Topics List (2 cols) */}
        <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Curriculum Topics & Syllabus</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {course.topics?.length || 0} Modules
                </span>
                {isInstructor && (
                  <button
                    onClick={() => setShowAddTopicModal(true)}
                    className="btn btn-primary btn-sm"
                    style={{ gap: '0.3rem', padding: '0.3rem 0.65rem' }}
                  >
                    <PlusCircle size={13} />
                    <span>Add Topic</span>
                  </button>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {course.topics?.map((topic, index) => (
                <div 
                  key={topic.id}
                  style={{
                    padding: '1.25rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-light)',
                    background: topic.mastery_score < 55 && topic.mastery_score > 0 ? '#fff1f2' : 'var(--bg-main)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '1rem'
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.35rem' }}>
                      <span style={{ 
                        width: 24, height: 24, borderRadius: '50%', background: 'var(--primary-light)', 
                        color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.75rem', fontWeight: 800 
                      }}>
                        {index + 1}
                      </span>
                      <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {topic.title}
                      </h4>
                      <span className={`badge badge-${topic.status || 'novice'}`}>
                        {topic.status || 'novice'}
                      </span>
                    </div>

                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.75rem', lineHeight: 1.4 }}>
                      {topic.description}
                    </p>

                    {/* Key Concepts Tags */}
                    {topic.key_concepts && topic.key_concepts.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.75rem' }}>
                        {topic.key_concepts.map((kc, i) => (
                          <span key={i} style={{ 
                            fontSize: '0.725rem', padding: '0.15rem 0.5rem', background: '#ffffff', 
                            borderRadius: 'var(--radius-full)', border: '1px solid var(--border-light)', color: 'var(--text-secondary)' 
                          }}>
                            {kc}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Topic Mastery Progress */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div className="progress-container" style={{ width: 140, height: 6 }}>
                        <div 
                          className={`progress-bar ${topic.mastery_score >= 70 ? 'progress-emerald' : (topic.mastery_score >= 45 ? 'progress-amber' : 'progress-rose')}`}
                          style={{ width: `${topic.mastery_score}%` }} 
                        />
                      </div>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {isInstructor ? `Avg: ${topic.mastery_score}%` : `${topic.mastery_score}%`}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        &bull; Est. {topic.estimated_minutes} min
                      </span>
                    </div>
                  </div>

                  {/* Topic Action Button */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {isInstructor ? (
                      <>
                        <button
                          onClick={() => {
                            setCustomQuizTopicId(topic.id.toString());
                            setCustomQuizTitle(`${topic.title} Assessment`);
                            setShowCreateQuizModal(true);
                          }}
                          className="btn btn-outline btn-sm"
                          style={{ whiteSpace: 'nowrap', gap: '0.3rem' }}
                        >
                          <HelpCircle size={13} />
                          <span>Create Quiz</span>
                        </button>
                        <button
                          onClick={() => {
                            setSelectedTopicId(topic.id.toString());
                            // Scroll to upload form
                            document.getElementById('upload-pdf-card')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ whiteSpace: 'nowrap', gap: '0.3rem' }}
                        >
                          <Upload size={13} />
                          <span>Upload PDF</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {onOpenStudyMaterials && (
                          <button
                            onClick={() => onOpenStudyMaterials(course.id)}
                            className="btn btn-secondary btn-sm"
                            style={{ whiteSpace: 'nowrap', gap: '0.3rem' }}
                            title="Study Topic Material"
                          >
                            <BookMarked size={13} color="#10b981" />
                            <span>Study PDF</span>
                          </button>
                        )}
                        <button
                          onClick={() => onStartQuiz(course.id, topic.id)}
                          className="btn btn-primary btn-sm"
                          style={{ whiteSpace: 'nowrap', gap: '0.3rem' }}
                        >
                          <Play size={13} />
                          <span>Take Quiz</span>
                        </button>
                        <button
                          onClick={() => onAskTutor(course.id, topic.id)}
                          className="btn btn-secondary btn-sm"
                          style={{ whiteSpace: 'nowrap' }}
                        >
                          Ask Tutor
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Instructor Upload Tools VS Student Study Materials Hub */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {isInstructor ? (
            /* ══════════════ INSTRUCTOR ONLY: Upload & Manage Materials ══════════════ */
            <>
              <div className="card" id="upload-pdf-card">
                <div className="card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Upload size={18} color="var(--primary)" />
                    <h3 className="card-title">Upload Study Material (PDF)</h3>
                  </div>
                </div>

                <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', marginBottom: '1.25rem', lineHeight: 1.4 }}>
                  Upload course study guides, slides, or textbook chapters. Documents are automatically parsed into semantic vector chunks for RAG tutoring and student PDF viewing.
                </p>

                <form onSubmit={handlePdfUpload} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Target Topic Module</label>
                    <select 
                      className="form-select"
                      value={selectedTopicId}
                      onChange={(e) => setSelectedTopicId(e.target.value)}
                      style={{ fontSize: '0.85rem' }}
                    >
                      <option value="">General Course Overview (All Topics)</option>
                      {course.topics?.map((t) => (
                        <option key={t.id} value={t.id}>{t.title}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Select Educational PDF</label>
                    <input 
                      type="file" 
                      accept=".pdf"
                      onChange={(e) => setSelectedFile(e.target.files[0])}
                      className="form-input" 
                      style={{ fontSize: '0.825rem', padding: '0.5rem' }}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!selectedFile || uploading}
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', gap: '0.4rem' }}
                  >
                    <Upload size={14} />
                    <span>{uploading ? 'Chunking & Indexing...' : 'Index Document to ChromaDB'}</span>
                  </button>
                </form>

                {uploadSuccess && (
                  <div style={{ 
                    marginTop: '1rem', 
                    padding: '0.75rem', 
                    background: 'var(--success-light)', 
                    border: '1px solid #a7f3d0', 
                    borderRadius: 'var(--radius-md)', 
                    color: '#065f46',
                    fontSize: '0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}>
                    <CheckCircle size={16} />
                    <span>{uploadSuccess}</span>
                  </div>
                )}
              </div>

              {/* Uploaded Documents List for Instructor */}
              <div className="card">
                <div className="card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <FileText size={18} color="var(--primary)" />
                    <h3 className="card-title">Indexed RAG Materials</h3>
                  </div>
                  <span className="badge badge-proficient" style={{ fontSize: '0.65rem' }}>
                    {course.documents?.length || 0} Docs
                  </span>
                </div>

                {course.documents?.length === 0 ? (
                  <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)', textAlign: 'center', padding: '1rem 0' }}>
                    No custom PDFs uploaded yet.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {course.documents?.map((doc) => (
                      <div 
                        key={doc.id}
                        style={{
                          padding: '0.75rem 0.85rem',
                          background: 'var(--bg-main)',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', overflow: 'hidden' }}>
                          <FileText size={18} color="#ef4444" style={{ flexShrink: 0 }} />
                          <div style={{ overflow: 'hidden' }}>
                            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                              {doc.file_name}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                              {doc.chunks_count} Vector Chunks &bull; {Math.round(doc.file_size / 1024)} KB
                            </div>
                          </div>
                        </div>
                        <span className="badge badge-mastered" style={{ fontSize: '0.65rem' }}>Ready</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* ══════════════ STUDENT VIEW: Coursera / Oracle Study Materials ══════════════ */
            <>
              {/* Study Materials Hub Banner */}
              <div className="card" style={{
                background: 'linear-gradient(135deg, #eef2ff 0%, #faf5ff 100%)',
                border: '1px solid #c7d2fe',
                padding: '1.5rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
                  <BookOpen size={22} color="var(--primary)" />
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                    Course Study Materials (PDFs)
                  </h3>
                </div>
                <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '1.25rem' }}>
                  Review official topic study guides, slides, and syllabus notes. Completing these materials unlocks topic quizzes and powers your Socratic AI Tutor.
                </p>
                {onOpenStudyMaterials && (
                  <button
                    onClick={() => onOpenStudyMaterials(course.id)}
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', gap: '0.45rem', justifyContent: 'center' }}
                  >
                    <BookMarked size={15} />
                    <span>Open Study Reader (Coursera Mode)</span>
                  </button>
                )}
              </div>

              {/* Study Materials List for Student */}
              <div className="card">
                <div className="card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <FileText size={18} color="var(--primary)" />
                    <h3 className="card-title">Available Reading Materials</h3>
                  </div>
                  <span className="badge badge-proficient" style={{ fontSize: '0.65rem' }}>
                    {course.documents?.length || 0} PDFs
                  </span>
                </div>

                {course.documents?.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '1.5rem 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    <BookOpen size={28} color="var(--text-muted)" style={{ margin: '0 auto 0.5rem' }} />
                    No study materials uploaded for this course yet.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {course.documents?.map((doc) => (
                      <div 
                        key={doc.id}
                        style={{
                          padding: '0.85rem 1rem',
                          background: 'var(--bg-main)',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', overflow: 'hidden' }}>
                          <FileText size={20} color="#ef4444" style={{ flexShrink: 0 }} />
                          <div style={{ overflow: 'hidden' }}>
                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                              {doc.file_name}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                              {Math.round(doc.file_size / 1024)} KB &bull; Verified Curriculum
                            </div>
                          </div>
                        </div>

                        {onOpenStudyMaterials ? (
                          <button
                            onClick={() => onOpenStudyMaterials(course.id)}
                            className="btn btn-secondary btn-sm"
                            style={{ gap: '0.3rem', fontSize: '0.75rem', flexShrink: 0 }}
                          >
                            <BookMarked size={12} color="#10b981" />
                            <span>Read</span>
                          </button>
                        ) : (
                          <a
                            href={api.studyMaterials.servePdf(course.id, doc.id)}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-secondary btn-sm"
                            style={{ gap: '0.3rem', fontSize: '0.75rem', flexShrink: 0, textDecoration: 'none' }}
                          >
                            <span>View</span>
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

        </div>
      </div>

      {/* ── MODAL: Add Syllabus Topic Module (Instructor) ── */}
      {showAddTopicModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          zIndex: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-xl)',
            maxWidth: 520,
            width: '100%',
            padding: '2rem',
            border: '1px solid var(--border-light)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <PlusCircle size={20} color="var(--primary)" />
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                  Add Syllabus Topic Module
                </h3>
              </div>
              <button
                onClick={() => setShowAddTopicModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            {topicError && (
              <div style={{ padding: '0.75rem', background: 'var(--danger-light)', color: '#b91c1c', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                {topicError}
              </div>
            )}

            <form onSubmit={handleAddTopic} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontSize: '0.8rem' }}>Topic Title *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Graph Neural Networks & Message Passing"
                  value={newTopic.title}
                  onChange={(e) => setNewTopic({ ...newTopic, title: e.target.value })}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontSize: '0.8rem' }}>Description</label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="Briefly describe what students will learn in this module..."
                  value={newTopic.description}
                  onChange={(e) => setNewTopic({ ...newTopic, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.75rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Est. Minutes</label>
                  <input
                    type="number"
                    className="form-input"
                    min={5}
                    max={300}
                    value={newTopic.estimated_minutes}
                    onChange={(e) => setNewTopic({ ...newTopic, estimated_minutes: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Key Concepts (comma-separated)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Message Passing, Aggregation, GCN"
                    value={newTopic.key_concepts_str}
                    onChange={(e) => setNewTopic({ ...newTopic, key_concepts_str: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowAddTopicModal(false)}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTopic}
                  className="btn btn-primary btn-sm"
                  style={{ gap: '0.4rem' }}
                >
                  <PlusCircle size={14} />
                  <span>{savingTopic ? 'Saving Topic...' : 'Add Topic Module'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: Create Custom Quiz with Question Builder (Instructor) ── */}
      {showCreateQuizModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          zIndex: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          overflowY: 'auto'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-xl)',
            maxWidth: 680,
            width: '100%',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            border: '1px solid var(--border-light)',
            overflow: 'hidden'
          }}>
            
            {/* Modal Header */}
            <div style={{ padding: '1.25rem 1.75rem', borderBottom: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <HelpCircle size={20} color="#7c3aed" />
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                  Create & Publish Quiz for Students
                </h3>
              </div>
              <button
                onClick={() => setShowCreateQuizModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.75rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {quizError && (
                <div style={{ padding: '0.75rem 1rem', background: 'var(--danger-light)', color: '#b91c1c', borderRadius: 'var(--radius-md)', fontSize: '0.85rem' }}>
                  {quizError}
                </div>
              )}

              {quizSuccess && (
                <div style={{ padding: '0.75rem 1rem', background: 'var(--success-light)', color: '#065f46', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <CheckCircle size={16} />
                  <span>{quizSuccess}</span>
                </div>
              )}

              <form id="custom-quiz-form" onSubmit={handleCreateCustomQuiz} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                
                {/* Quiz Metadata */}
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.75rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Quiz Title *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Arrays & Pointers Mastery Quiz"
                      value={customQuizTitle}
                      onChange={(e) => setCustomQuizTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Target Topic</label>
                    <select
                      className="form-select"
                      value={customQuizTopicId}
                      onChange={(e) => setCustomQuizTopicId(e.target.value)}
                    >
                      <option value="">General Course Assessment</option>
                      {course.topics?.map((t) => (
                        <option key={t.id} value={t.id}>{t.title}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Difficulty</label>
                    <select
                      className="form-select"
                      value={customQuizDiff}
                      onChange={(e) => setCustomQuizDiff(e.target.value)}
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Time Limit (Minutes)</label>
                    <input
                      type="number"
                      className="form-input"
                      min={1}
                      max={120}
                      value={customQuizTime}
                      onChange={(e) => setCustomQuizTime(e.target.value)}
                    />
                  </div>
                </div>

                <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)' }} />

                {/* Question Builder */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                      Quiz Questions ({quizQuestions.length})
                    </h4>
                    <button
                      type="button"
                      onClick={handleAddQuestionField}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: '0.35rem', fontSize: '0.78rem' }}
                    >
                      <PlusCircle size={13} color="var(--primary)" />
                      <span>Add Another Question</span>
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {quizQuestions.map((q, qIdx) => (
                      <div
                        key={qIdx}
                        style={{
                          padding: '1.25rem',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--border-light)',
                          background: '#f8fafc',
                          position: 'relative'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                          <span style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '0.85rem' }}>
                            Question #{qIdx + 1}
                          </span>
                          {quizQuestions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveQuestionField(qIdx)}
                              style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--danger)', fontSize: '0.75rem', fontWeight: 600 }}
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        {/* Question Text */}
                        <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                          <label className="form-label" style={{ fontSize: '0.78rem' }}>Question Prompt *</label>
                          <textarea
                            className="form-input"
                            rows={2}
                            placeholder="Enter the question text here..."
                            value={q.text}
                            onChange={(e) => handleQuestionChange(qIdx, 'text', e.target.value)}
                            required
                          />
                        </div>

                        {/* 4 Multiple Choice Options */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.75rem' }}>
                          <label className="form-label" style={{ fontSize: '0.78rem' }}>Answer Options (Select correct option)</label>
                          {['A', 'B', 'C', 'D'].map((letter, optIdx) => (
                            <div key={optIdx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <input
                                type="radio"
                                name={`correct-${qIdx}`}
                                checked={q.correct_answer === q.options[optIdx] && q.options[optIdx] !== ''}
                                onChange={() => handleQuestionChange(qIdx, 'correct_answer', q.options[optIdx])}
                                title="Mark as correct answer"
                                style={{ cursor: 'pointer', width: 16, height: 16 }}
                              />
                              <span style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-secondary)', width: 18 }}>
                                {letter})
                              </span>
                              <input
                                type="text"
                                className="form-input"
                                placeholder={`Option ${letter}`}
                                value={q.options[optIdx] || ''}
                                onChange={(e) => {
                                  handleOptionChange(qIdx, optIdx, e.target.value);
                                  // Update correct_answer if this was selected
                                  if (q.correct_answer === q.options[optIdx]) {
                                    handleQuestionChange(qIdx, 'correct_answer', e.target.value);
                                  }
                                }}
                                style={{ fontSize: '0.825rem', padding: '0.4rem 0.65rem' }}
                                required={optIdx < 2}
                              />
                            </div>
                          ))}
                        </div>

                        {/* Explanation */}
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem' }}>Explanation / Solution Key</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Why is this answer correct? (Displayed to students after submission)"
                            value={q.explanation}
                            onChange={(e) => handleQuestionChange(qIdx, 'explanation', e.target.value)}
                            style={{ fontSize: '0.8rem', padding: '0.4rem 0.65rem' }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </form>
            </div>

            {/* Modal Footer */}
            <div style={{ padding: '1rem 1.75rem', borderTop: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.75rem', background: '#f8fafc' }}>
              <button
                type="button"
                onClick={() => setShowCreateQuizModal(false)}
                className="btn btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="custom-quiz-form"
                disabled={savingQuiz}
                className="btn btn-primary btn-sm"
                style={{ gap: '0.4rem', background: '#7c3aed', borderColor: '#7c3aed' }}
              >
                <HelpCircle size={14} />
                <span>{savingQuiz ? 'Publishing Quiz...' : 'Publish Quiz for Students'}</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
