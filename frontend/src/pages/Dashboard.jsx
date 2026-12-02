import React, { useState, useEffect } from 'react';
import { 
  Award, 
  BrainCircuit, 
  Flame, 
  Clock, 
  AlertTriangle, 
  ArrowRight, 
  BookOpen, 
  TrendingUp, 
  CheckCircle2, 
  ChevronRight,
  Sparkles,
  Bot
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import InstructorDashboard from '../components/InstructorDashboard';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function Dashboard({ setCurrentTab, setSelectedCourseId, onStartQuiz }) {
  const { user, profile } = useAuth();

  // If logged in as an Instructor or Admin, show Instructor Dashboard
  if (user?.role === 'instructor' || user?.role === 'admin') {
    return (
      <InstructorDashboard
        setCurrentTab={setCurrentTab}
        setSelectedCourseId={setSelectedCourseId}
      />
    );
  }

  const [analytics, setAnalytics] = useState(null);
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [analyticsData, enrolledData] = await Promise.all([
        api.analytics.getDashboard(),
        api.courses.getEnrolled(),
      ]);
      setAnalytics(analyticsData);
      setEnrolledCourses(enrolledData);
    } catch (err) {
      console.error('Error loading dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
        <div style={{ display: 'inline-block', width: 32, height: 32, border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', fontWeight: 600 }}>Calibrating your adaptive dashboard...</p>
        <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // Trajectory Chart Data
  const trajectoryLabels = analytics?.performance_trajectory?.map(t => t.date) || ['Start'];
  const trajectoryScores = analytics?.performance_trajectory?.map(t => t.percentage) || [60];

  const chartData = {
    labels: trajectoryLabels.length > 0 ? trajectoryLabels : ['Initial'],
    datasets: [
      {
        label: 'Quiz Score %',
        data: trajectoryScores.length > 0 ? trajectoryScores : [60],
        borderColor: '#4f46e5',
        backgroundColor: 'rgba(79, 70, 229, 0.1)',
        fill: true,
        tension: 0.35,
        pointBackgroundColor: '#4f46e5',
        pointRadius: 4,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `Score: ${ctx.parsed.y}%`,
        },
      },
    },
    scales: {
      y: { min: 0, max: 100, grid: { color: '#f1f5f9' } },
      x: { grid: { display: false } },
    },
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Struggle Alert Banner if active interventions exist */}
      {analytics?.active_interventions_count > 0 && (
        <div style={{
          background: 'linear-gradient(135deg, #fff1f2 0%, #fee2e2 100%)',
          border: '1px solid #fecaca',
          borderRadius: 'var(--radius-lg)',
          padding: '1.25rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ 
              width: 44, height: 44, borderRadius: '50%', background: '#fee2e2', 
              color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' 
            }}>
              <AlertTriangle size={24} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#991b1b' }}>
                Struggle Detected: Remedial Intervention Recommended
              </h3>
              <p style={{ fontSize: '0.85rem', color: '#b91c1c' }}>
                The adaptive engine identified hesitation and concept difficulty in your recent assessments. Review targeted flashcards now.
              </p>
            </div>
          </div>
          <button
            onClick={() => setCurrentTab('interventions')}
            className="btn btn-danger btn-sm"
            style={{ fontWeight: 700, gap: '0.4rem', whiteSpace: 'nowrap' }}
          >
            <span>Open Struggle Hub</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {/* KPI Stats Row */}
      <div className="grid-cols-4">
        <div className="card">
          <div className="card-header">
            <span style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-muted)' }}>OVERALL MASTERY</span>
            <Award size={18} color="var(--primary)" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            {analytics?.overall_mastery || 0}%
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
            <div className="progress-container" style={{ flex: 1 }}>
              <div 
                className="progress-bar progress-indigo" 
                style={{ width: `${analytics?.overall_mastery || 0}%` }} 
              />
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary)' }}>
              {analytics?.overall_mastery >= 75 ? 'Advanced' : (analytics?.overall_mastery >= 50 ? 'Intermediate' : 'Novice')}
            </span>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-muted)' }}>QUIZZES COMPLETED</span>
            <BrainCircuit size={18} color="#10b981" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            {analytics?.total_quizzes_taken || 0}
          </div>
          <div style={{ fontSize: '0.775rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
            Time spent: {Math.round((analytics?.total_time_spent_seconds || 0) / 60)} minutes
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-muted)' }}>TOPICS MASTERED</span>
            <CheckCircle2 size={18} color="#059669" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#059669' }}>
            {analytics?.topics_mastered_count || 0}
          </div>
          <div style={{ fontSize: '0.775rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
            Threshold: &ge; 85% mastery score
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-muted)' }}>STUDY STREAK</span>
            <Flame size={18} color="#f59e0b" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#d97706' }}>
            {analytics?.streaks_count || 1} Days
          </div>
          <div style={{ fontSize: '0.775rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
            🔥 Keep your streak active today!
          </div>
        </div>
      </div>

      {/* Main Grid: Enrolled Courses & Adaptive Trajectory Chart */}
      <div className="grid-cols-2">
        {/* Left: Enrolled Courses */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Enrolled Courses</h3>
            <button 
              onClick={() => setCurrentTab('courses')}
              style={{ background: 'transparent', border: 'none', color: 'var(--primary)', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
            >
              Browse All &rarr;
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {enrolledCourses.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-secondary)' }}>
                <p>You haven't enrolled in any courses yet.</p>
                <button onClick={() => setCurrentTab('courses')} className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }}>
                  Explore Catalog
                </button>
              </div>
            ) : (
              enrolledCourses.map((c) => (
                <div 
                  key={c.id}
                  style={{
                    padding: '1rem',
                    border: '1px solid var(--border-light)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-main)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <div style={{ flex: 1, marginRight: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span className="badge badge-proficient" style={{ fontSize: '0.7rem' }}>{c.code}</span>
                      <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>{c.title}</h4>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem' }}>
                      <div className="progress-container" style={{ flex: 1, height: 6 }}>
                        <div 
                          className="progress-bar progress-emerald" 
                          style={{ width: `${c.average_mastery || 0}%` }} 
                        />
                      </div>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                        {c.average_mastery}%
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedCourseId(c.id);
                      setCurrentTab('courses');
                    }}
                    className="btn btn-secondary btn-sm"
                  >
                    Open
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Performance Trajectory Chart */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Performance Trajectory</h3>
              <p style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
                Recent assessment scores tracked dynamically
              </p>
            </div>
            <TrendingUp size={20} color="var(--primary)" />
          </div>

          <div style={{ height: 220, position: 'relative' }}>
            <Line data={chartData} options={chartOptions} />
          </div>
        </div>
      </div>

      {/* Recommended Next Actions Row */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sparkles size={20} color="#7c3aed" />
            <h3 className="card-title">Adaptive Learning Path Recommendations</h3>
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Dynamically Generated</span>
        </div>

        <div className="grid-cols-3">
          {analytics?.recommended_activities?.map((act, idx) => (
            <div 
              key={idx}
              style={{
                padding: '1.25rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-light)',
                background: act.priority === 'High' ? 'var(--warning-light)' : 'var(--bg-main)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span className={`badge ${act.priority === 'High' ? 'badge-hard' : 'badge-medium'}`}>
                    {act.badge}
                  </span>
                </div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                  {act.title}
                </h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {act.description}
                </p>
              </div>

              <button
                onClick={() => {
                  if (act.type === 'intervention') setCurrentTab('interventions');
                  else if (act.type === 'ai_tutor') setCurrentTab('tutor');
                  else if (act.type === 'adaptive_quiz') {
                    onStartQuiz(act.course_id, act.topic_id);
                  }
                }}
                className={`btn btn-sm ${act.priority === 'High' ? 'btn-danger' : 'btn-primary'}`}
                style={{ marginTop: '1rem', width: '100%' }}
              >
                <span>Take Action</span>
                <ChevronRight size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Weak Topics Deep-Dive Table */}
      {analytics?.weak_topics?.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Weak Topics Requiring Attention (&lt; 65% Mastery)</h3>
              <p style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
                Target these specific concepts to rapidly raise your overall mastery score.
              </p>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-light)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Topic</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Course</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Current Mastery</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Intervention</th>
                  <th style={{ padding: '0.75rem 0.5rem', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {analytics.weak_topics.map((wt) => (
                  <tr key={wt.topic_id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                    <td style={{ padding: '0.85rem 0.5rem', fontWeight: 600 }}>{wt.topic_title}</td>
                    <td style={{ padding: '0.85rem 0.5rem', color: 'var(--text-secondary)' }}>{wt.course_title}</td>
                    <td style={{ padding: '0.85rem 0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div className="progress-container" style={{ width: 80, height: 6 }}>
                          <div 
                            className="progress-bar progress-rose" 
                            style={{ width: `${wt.mastery_score}%` }} 
                          />
                        </div>
                        <span style={{ fontWeight: 700, color: '#dc2626' }}>{wt.mastery_score}%</span>
                      </div>
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem' }}>
                      <span className="badge badge-novice">{wt.status}</span>
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem' }}>
                      {wt.has_intervention ? (
                        <span className="badge badge-hard" style={{ fontSize: '0.65rem' }}>Active Flashcards</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>None</span>
                      )}
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem', textAlign: 'right' }}>
                      <button
                        onClick={() => onStartQuiz(wt.course_id, wt.topic_id)}
                        className="btn btn-outline btn-sm"
                      >
                        Practice
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}

