import React, { useState, useEffect } from 'react';
import {
  Users,
  BookOpen,
  Award,
  BrainCircuit,
  Search,
  Filter,
  ArrowRight,
  CheckCircle,
  Clock,
  AlertTriangle,
  FileText,
  TrendingUp,
  School,
  ExternalLink,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function InstructorDashboard({ setCurrentTab, setSelectedCourseId }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search & filter state
  const [search, setSearch] = useState('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState('All');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('All');

  useEffect(() => {
    loadInstructorAnalytics();
  }, []);

  const loadInstructorAnalytics = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.analytics.getInstructorDashboard();
      setData(res);
    } catch (err) {
      console.error('Failed to load instructor analytics:', err);
      setError(err.message || 'Could not load instructor analytics.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
        <div style={{ display: 'inline-block', width: 36, height: 36, border: '3px solid #e2e8f0', borderTopColor: '#7c3aed', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>Loading student enrollment and progress analytics...</p>
        <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
        <ShieldAlert size={36} color="var(--danger)" style={{ margin: '0 auto 1rem' }} />
        <h3>Failed to load Instructor Dashboard</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>{error}</p>
        <button onClick={loadInstructorAnalytics} className="btn btn-primary" style={{ marginTop: '1rem' }}>Retry</button>
      </div>
    );
  }

  if (!data) return null;

  const { summary, students_progress, courses_overview, struggling_topics } = data;

  // Filter students by search keyword, course, and status
  const filteredStudents = students_progress.filter((s) => {
    const matchesSearch =
      s.student_name.toLowerCase().includes(search.toLowerCase()) ||
      s.student_email.toLowerCase().includes(search.toLowerCase()) ||
      s.course_title.toLowerCase().includes(search.toLowerCase()) ||
      s.course_code.toLowerCase().includes(search.toLowerCase());

    const matchesCourse =
      selectedCourseFilter === 'All' || s.course_code === selectedCourseFilter;

    const matchesStatus =
      selectedStatusFilter === 'All' || s.performance_status === selectedStatusFilter;

    return matchesSearch && matchesCourse && matchesStatus;
  });

  const courseCodes = ['All', ...new Set(courses_overview.map((c) => c.course_code))];
  const performanceStatuses = ['All', 'Proficient', 'Developing', 'Needs Attention'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

      {/* Hero Welcome Banner for Instructor */}
      <div className="card" style={{
        background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)',
        color: '#ffffff',
        padding: '2rem 2.25rem',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-md)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1.5rem'
      }}>
        <div style={{ maxWidth: 640 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span style={{
              background: 'rgba(124, 58, 237, 0.3)',
              color: '#c4b5fd',
              padding: '0.2rem 0.65rem',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.75rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}>
              <School size={13} />
              INSTRUCTOR PORTAL
            </span>
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: '0 0 0.5rem 0', color: '#ffffff' }}>
            Welcome, {user?.full_name || 'Instructor'}
          </h1>
          <p style={{ fontSize: '0.925rem', color: '#cbd5e1', lineHeight: 1.6, margin: 0 }}>
            Monitor real-time student mastery, enrolled courses, quiz evaluations, and PDF reading progress across your curriculum.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={() => setCurrentTab('courses')}
            className="btn"
            style={{ background: '#ffffff', color: '#312e81', fontWeight: 700, gap: '0.5rem' }}
          >
            <BookOpen size={16} />
            <span>Manage Courses & PDFs</span>
          </button>
        </div>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid-cols-4">
        
        {/* Total Students Enrolled */}
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.5rem' }}>
          <div style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            flexShrink: 0
          }}>
            <Users size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              ENROLLED STUDENTS
            </div>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
              {summary.total_students_enrolled}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>
              {summary.total_enrollments} total course enrollments
            </div>
          </div>
        </div>

        {/* Active Courses */}
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.5rem' }}>
          <div style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            background: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            flexShrink: 0
          }}>
            <BookOpen size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              MANAGED COURSES
            </div>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
              {summary.total_courses}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Active curriculum tracks
            </div>
          </div>
        </div>

        {/* Cohort Average Mastery */}
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.5rem' }}>
          <div style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            background: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            flexShrink: 0
          }}>
            <Award size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              COHORT AVG MASTERY
            </div>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#10b981', lineHeight: 1.2 }}>
              {summary.cohort_average_mastery}%
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Adaptive calibrated score
            </div>
          </div>
        </div>

        {/* Quizzes Evaluated */}
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.5rem' }}>
          <div style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            background: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            flexShrink: 0
          }}>
            <BrainCircuit size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              QUIZZES EVALUATED
            </div>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
              {summary.total_quizzes_evaluated}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 600 }}>
              {summary.active_interventions_count} students flagged for support
            </div>
          </div>
        </div>

      </div>

      {/* Main Student Progress & Enrollment Table */}
      <div className="card" style={{ padding: '1.75rem' }}>
        
        {/* Table Header & Search Filter Toolbar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Student Enrollment & Progress Tracker
            </h2>
            <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', marginTop: '0.2rem', margin: 0 }}>
              Showing {filteredStudents.length} of {students_progress.length} student course enrollments
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Search input */}
            <div style={{ position: 'relative', minWidth: 240 }}>
              <Search size={16} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-input"
                placeholder="Search student or course..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ paddingLeft: '2.25rem', fontSize: '0.85rem' }}
              />
            </div>

            {/* Course Filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Filter size={15} color="var(--text-muted)" />
              <select
                className="form-select"
                value={selectedCourseFilter}
                onChange={(e) => setSelectedCourseFilter(e.target.value)}
                style={{ fontSize: '0.85rem', padding: '0.45rem 1.8rem 0.45rem 0.75rem' }}
              >
                {courseCodes.map((code) => (
                  <option key={code} value={code}>
                    {code === 'All' ? 'All Courses' : code}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <select
              className="form-select"
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              style={{ fontSize: '0.85rem', padding: '0.45rem 1.8rem 0.45rem 0.75rem' }}
            >
              {performanceStatuses.map((st) => (
                <option key={st} value={st}>
                  {st === 'All' ? 'All Statuses' : st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table Content */}
        {filteredStudents.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', background: '#f8fafc', borderRadius: 'var(--radius-md)' }}>
            <Users size={36} color="var(--text-muted)" style={{ margin: '0 auto 0.75rem' }} />
            <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>No student records matched your filters</h4>
            <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              Try clearing your search query or selecting "All Courses".
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-light)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Student</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Enrolled Course</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Course Mastery</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Quiz Results</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Study Materials (PDFs)</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Performance Status</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st) => (
                  <tr
                    key={st.enrollment_id}
                    style={{
                      borderBottom: '1px solid var(--border-light)',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8fafc'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    
                    {/* Student Avatar & Name */}
                    <td style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          flexShrink: 0
                        }}>
                          {st.student_name ? st.student_name[0] : 'S'}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                            {st.student_name}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {st.student_email}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Enrolled Course */}
                    <td style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                        <span className="badge badge-proficient" style={{ fontSize: '0.7rem' }}>
                          {st.course_code}
                        </span>
                      </div>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {st.course_title}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        Enrolled: {st.enrolled_at}
                      </div>
                    </td>

                    {/* Course Mastery */}
                    <td style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                        <span style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                          {st.course_mastery}%
                        </span>
                      </div>
                      <div className="progress-container" style={{ width: 120, height: 6 }}>
                        <div
                          className={`progress-bar ${st.course_mastery >= 70 ? 'progress-emerald' : (st.course_mastery >= 45 ? 'progress-amber' : 'progress-rose')}`}
                          style={{ width: `${st.course_mastery}%` }}
                        />
                      </div>
                    </td>

                    {/* Quiz Results */}
                    <td style={{ padding: '1rem' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {st.quizzes_taken} {st.quizzes_taken === 1 ? 'quiz' : 'quizzes'} taken
                      </div>
                      <div style={{ fontSize: '0.75rem', color: st.average_quiz_score >= 70 ? '#10b981' : 'var(--text-muted)' }}>
                        Avg Score: {st.average_quiz_score}%
                      </div>
                    </td>

                    {/* Study Materials */}
                    <td style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.35rem' }}>
                        <FileText size={14} color="#6366f1" />
                        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                          {st.materials_completed}/{st.total_materials} completed
                        </span>
                      </div>
                      <div className="progress-container" style={{ width: 110, height: 6 }}>
                        <div
                          className="progress-bar progress-indigo"
                          style={{ width: `${st.materials_percentage}%` }}
                        />
                      </div>
                    </td>

                    {/* Performance Status Badge */}
                    <td style={{ padding: '1rem' }}>
                      <span className={`badge ${
                        st.performance_status === 'Proficient'
                          ? 'badge-mastered'
                          : st.performance_status === 'Developing'
                          ? 'badge-developing'
                          : 'badge-novice'
                      }`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        {st.performance_status === 'Needs Attention' && <AlertTriangle size={12} />}
                        {st.performance_status === 'Proficient' && <CheckCircle size={12} />}
                        {st.performance_status}
                      </span>
                      {st.has_active_intervention && (
                        <div style={{ marginTop: '0.3rem', fontSize: '0.7rem', color: '#dc2626', fontWeight: 600 }}>
                          Struggle Flag Active
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      <button
                        onClick={() => {
                          setSelectedCourseId(st.course_id);
                          setCurrentTab('courses');
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '0.35rem' }}
                        title="View Course Curriculum & Materials"
                      >
                        <span>Course</span>
                        <ChevronRight size={13} />
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Courses Overview & Struggling Topics Grid */}
      <div className="grid-cols-3">
        
        {/* Left (2 cols): Course Cards Overview */}
        <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Curriculum Overview & Cohort Sizes</h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {courses_overview.length} Courses Offered
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {courses_overview.map((c) => (
                <div
                  key={c.course_id}
                  style={{
                    padding: '1.25rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-light)',
                    background: 'var(--bg-main)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem'
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span className="badge badge-proficient">{c.course_code}</span>
                      <span className="badge badge-medium">{c.category}</span>
                      <span className="badge badge-easy">{c.difficulty_level}</span>
                    </div>
                    <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0.25rem 0' }}>
                      {c.course_title}
                    </h4>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {c.total_topics} Topics &bull; {c.total_materials} Study Materials (PDFs)
                    </div>
                  </div>

                  {/* Course stats */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', textAlign: 'right' }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>STUDENTS</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary)' }}>
                        {c.enrolled_students_count}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>AVG MASTERY</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#10b981' }}>
                        {c.average_mastery}%
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setSelectedCourseId(c.course_id);
                        setCurrentTab('courses');
                      }}
                      className="btn btn-primary btn-sm"
                      style={{ gap: '0.35rem' }}
                    >
                      <span>View Course</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right (1 col): Struggling Topics Requiring Instructor Attention */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertTriangle size={18} color="#f59e0b" />
                <h3 className="card-title">Struggling Topics</h3>
              </div>
              <span className="badge badge-developing" style={{ fontSize: '0.65rem' }}>
                Needs Review
              </span>
            </div>

            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1rem', lineHeight: 1.4 }}>
              Topics where student cohort mastery is low. Recommended for instructor review lectures or supplemental readings.
            </p>

            {struggling_topics.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                <CheckCircle size={28} color="#10b981" style={{ margin: '0 auto 0.5rem' }} />
                No critical struggling topics flagged in current cohort.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {struggling_topics.map((top) => (
                  <div
                    key={top.topic_id}
                    style={{
                      padding: '0.85rem 1rem',
                      background: '#fff1f2',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid #fecdd3'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span className="badge badge-novice" style={{ fontSize: '0.65rem' }}>{top.course_code}</span>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#be123c' }}>
                        {top.average_mastery}% Cohort Avg
                      </span>
                    </div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#9f1239', lineHeight: 1.3 }}>
                      {top.topic_title}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#be123c', marginTop: '0.35rem' }}>
                      {top.struggling_students_count} {top.struggling_students_count === 1 ? 'student' : 'students'} scored below 60%
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}

