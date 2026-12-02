import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Search, 
  Filter, 
  GraduationCap, 
  Sparkles, 
  ArrowRight, 
  CheckCircle, 
  Upload, 
  FileText,
  Compass,
  Play,
  BookMarked,
  PlusCircle,
  X,
  School
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Courses({ onSelectCourse, onStartDiagnostic, onStartQuiz, onOpenStudyMaterials }) {
  const { user } = useAuth();
  const isInstructor = user?.role === 'instructor' || user?.role === 'admin';

  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState(null);

  // Instructor Create Course Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCourse, setNewCourse] = useState({
    title: '',
    code: '',
    description: '',
    category: 'Computer Science',
    difficulty_level: 'Intermediate'
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    loadCourses();
  }, []);

  const loadCourses = async () => {
    try {
      setLoading(true);
      const data = await api.courses.getAll();
      setCourses(data);
    } catch (err) {
      console.error('Failed to load courses:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleEnroll = async (courseId, e) => {
    e.stopPropagation();
    try {
      setEnrollingId(courseId);
      await api.courses.enroll(courseId);
      await loadCourses();
    } catch (err) {
      alert(err.message || 'Enrollment failed');
    } finally {
      setEnrollingId(null);
    }
  };

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    setCreateError('');
    if (!newCourse.title.trim() || !newCourse.code.trim()) {
      setCreateError('Course title and code are required.');
      return;
    }

    try {
      setCreating(true);
      const created = await api.courses.create({
        title: newCourse.title.trim(),
        code: newCourse.code.trim().toUpperCase(),
        description: newCourse.description.trim(),
        category: newCourse.category,
        difficulty_level: newCourse.difficulty_level
      });
      setShowCreateModal(false);
      setNewCourse({
        title: '',
        code: '',
        description: '',
        category: 'Computer Science',
        difficulty_level: 'Intermediate'
      });
      await loadCourses();
      // Auto-open created course
      if (created?.id) {
        onSelectCourse(created.id);
      }
    } catch (err) {
      setCreateError(err.message || 'Failed to create course');
    } finally {
      setCreating(false);
    }
  };

  const filtered = courses.filter((c) => {
    const matchesSearch = c.title.toLowerCase().includes(search.toLowerCase()) || 
                          c.code.toLowerCase().includes(search.toLowerCase()) ||
                          (c.description && c.description.toLowerCase().includes(search.toLowerCase()));
    const matchesCategory = category === 'All' || c.category === category;
    return matchesSearch && matchesCategory;
  });

  const categories = ['All', ...new Set(courses.map(c => c.category))];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Instructor Notice Banner */}
      {isInstructor && (
        <div style={{
          background: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)',
          border: '1px solid #c4b5fd',
          borderRadius: 'var(--radius-md)',
          padding: '1rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <School size={20} color="#7c3aed" />
            <div>
              <div style={{ fontWeight: 800, color: '#4c1d95', fontSize: '0.95rem' }}>
                Instructor Curriculum Management
              </div>
              <div style={{ fontSize: '0.78rem', color: '#6d28d9' }}>
                You have educator permissions to author courses, upload study materials (PDFs), and publish quizzes for students.
              </div>
            </div>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn btn-primary btn-sm"
            style={{ gap: '0.4rem', background: '#7c3aed', borderColor: '#7c3aed' }}
          >
            <PlusCircle size={15} />
            <span>Create New Course</span>
          </button>
        </div>
      )}

      {/* Search & Category Filter Toolbar */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        gap: '1rem',
        flexWrap: 'wrap'
      }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
          <Search size={18} style={{ position: 'absolute', left: 14, top: 12, color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="form-input"
            placeholder="Search courses by code, title, or keywords..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: '2.5rem' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Filter size={16} color="var(--text-muted)" />
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`btn btn-sm ${category === cat ? 'btn-primary' : 'btn-secondary'}`}
            >
              {cat}
            </button>
          ))}
          {isInstructor && !showCreateModal && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="btn btn-primary btn-sm"
              style={{ gap: '0.35rem' }}
            >
              <PlusCircle size={14} />
              <span>New Course</span>
            </button>
          )}
        </div>
      </div>

      {/* Course Creation Modal for Instructor */}
      {showCreateModal && (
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
            maxWidth: 540,
            width: '100%',
            padding: '2rem',
            border: '1px solid var(--border-light)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <PlusCircle size={20} color="var(--primary)" />
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                  Create New Course
                </h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            {createError && (
              <div style={{ padding: '0.75rem', background: 'var(--danger-light)', color: '#b91c1c', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateCourse} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.75rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Course Code *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. CS302"
                    value={newCourse.code}
                    onChange={(e) => setNewCourse({ ...newCourse, code: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Course Title *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Distributed Database Architecture"
                    value={newCourse.title}
                    onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Category</label>
                  <select
                    className="form-select"
                    value={newCourse.category}
                    onChange={(e) => setNewCourse({ ...newCourse, category: e.target.value })}
                  >
                    <option value="Computer Science">Computer Science</option>
                    <option value="Artificial Intelligence">Artificial Intelligence</option>
                    <option value="Cloud & DevOps">Cloud & DevOps</option>
                    <option value="Data Engineering">Data Engineering</option>
                    <option value="Cybersecurity">Cybersecurity</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Difficulty Level</label>
                  <select
                    className="form-select"
                    value={newCourse.difficulty_level}
                    onChange={(e) => setNewCourse({ ...newCourse, difficulty_level: e.target.value })}
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                    <option value="All Levels">All Levels</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontSize: '0.8rem' }}>Course Description</label>
                <textarea
                  className="form-input"
                  rows={3}
                  placeholder="Outline core foundations, learning objectives, and topics..."
                  value={newCourse.description}
                  onChange={(e) => setNewCourse({ ...newCourse, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="btn btn-primary btn-sm"
                  style={{ gap: '0.4rem' }}
                >
                  <PlusCircle size={14} />
                  <span>{creating ? 'Creating Course...' : 'Create Course'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Course Cards Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <div style={{ display: 'inline-block', width: 28, height: 28, border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <BookOpen size={36} color="var(--text-muted)" style={{ margin: '0 auto 1rem' }} />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>No courses matched your query</h3>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Try refining your search keyword or category filter.</p>
          {isInstructor && (
            <button onClick={() => setShowCreateModal(true)} className="btn btn-primary btn-sm" style={{ marginTop: '1rem', gap: '0.4rem' }}>
              <PlusCircle size={14} /> Create New Course
            </button>
          )}
        </div>
      ) : (
        <div className="grid-cols-3">
          {filtered.map((course) => (
            <div 
              key={course.id}
              className="card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                cursor: 'pointer'
              }}
              onClick={() => onSelectCourse(course.id)}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <span className="badge badge-proficient">{course.code}</span>
                  <span className={`badge ${course.difficulty_level === 'Advanced' ? 'badge-hard' : 'badge-medium'}`}>
                    {course.difficulty_level}
                  </span>
                </div>

                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.5rem', lineHeight: 1.3 }}>
                  {course.title}
                </h3>

                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '1rem', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {course.description || 'Master core foundational concepts with adaptive questions and AI tutoring.'}
                </p>
              </div>

              <div>
                {/* Course Indicator */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{course.topics_count} Syllabus Topics</span>
                    <span style={{ color: 'var(--primary)' }}>
                      {isInstructor ? `Cohort Avg: ${course.average_mastery}%` : `${course.average_mastery}% Mastery`}
                    </span>
                  </div>
                  <div className="progress-container" style={{ height: 6 }}>
                    <div 
                      className="progress-bar progress-emerald" 
                      style={{ width: `${course.average_mastery || 0}%` }} 
                    />
                  </div>
                </div>

                {/* Actions: Instructor View vs Student View */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {isInstructor ? (
                    /* INSTRUCTOR ACTION BUTTONS - NO ENROLLMENT NEEDED */
                    <>
                      <button 
                        onClick={(e) => { e.stopPropagation(); onSelectCourse(course.id); }}
                        className="btn btn-primary btn-sm"
                        style={{ flex: 1, gap: '0.35rem' }}
                      >
                        <span>Manage Curriculum</span>
                        <ArrowRight size={14} />
                      </button>
                      {onOpenStudyMaterials && (
                        <button
                          onClick={(e) => { e.stopPropagation(); onOpenStudyMaterials(course.id); }}
                          className="btn btn-secondary btn-sm"
                          title="Study Materials (PDFs)"
                          style={{ gap: '0.3rem' }}
                        >
                          <BookMarked size={14} color="#10b981" />
                        </button>
                      )}
                    </>
                  ) : course.enrolled ? (
                    /* ENROLLED STUDENT ACTION BUTTONS */
                    <>
                      <button 
                        onClick={(e) => { e.stopPropagation(); onSelectCourse(course.id); }}
                        className="btn btn-primary btn-sm"
                        style={{ flex: 1 }}
                      >
                        <span>Syllabus & PDFs</span>
                        <ArrowRight size={14} />
                      </button>
                      {onOpenStudyMaterials && (
                        <button
                          onClick={(e) => { e.stopPropagation(); onOpenStudyMaterials(course.id); }}
                          className="btn btn-secondary btn-sm"
                          title="Study Materials"
                          style={{ gap: '0.3rem' }}
                        >
                          <BookMarked size={14} color="#10b981" />
                        </button>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); onStartDiagnostic(course.id); }}
                        className="btn btn-secondary btn-sm"
                        title="Take Diagnostic Placement Exam"
                      >
                        <Compass size={14} />
                      </button>
                    </>
                  ) : (
                    /* UNENROLLED STUDENT BUTTON */
                    <button
                      onClick={(e) => handleEnroll(course.id, e)}
                      disabled={enrollingId === course.id}
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%' }}
                    >
                      {enrollingId === course.id ? 'Enrolling...' : 'Enroll Now'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}
