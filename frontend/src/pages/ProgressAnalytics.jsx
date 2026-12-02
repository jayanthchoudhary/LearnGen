import React, { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, Clock, CheckCircle2, Award, BookOpen } from 'lucide-react';
import { api } from '../services/api';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

export default function ProgressAnalytics({ onStartQuiz }) {
  const [matrix, setMatrix] = useState([]);
  const [weakTopics, setWeakTopics] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const [matrixData, weakData] = await Promise.all([
        api.analytics.getMasteryMatrix(),
        api.analytics.getWeakTopics()
      ]);
      setMatrix(matrixData);
      setWeakTopics(weakData);
    } catch (err) {
      console.error('Failed to load mastery matrix:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem' }}>
        <div style={{ display: 'inline-block', width: 32, height: 32, border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Computing Mastery Matrix...</p>
      </div>
    );
  }

  // Aggregate all topics for the bar chart
  const allTopics = [];
  matrix.forEach(c => {
    c.topics.forEach(t => {
      allTopics.push({
        label: t.title.length > 20 ? t.title.substring(0, 18) + '...' : t.title,
        mastery: t.mastery_score,
        status: t.status,
        course_id: c.course_id,
        topic_id: t.topic_id
      });
    });
  });

  const barChartData = {
    labels: allTopics.map(t => t.label),
    datasets: [
      {
        label: 'Topic Mastery %',
        data: allTopics.map(t => t.mastery),
        backgroundColor: allTopics.map(t => 
          t.mastery >= 75 ? '#10b981' : (t.mastery >= 50 ? '#6366f1' : '#f43f5e')
        ),
        borderRadius: 6,
      }
    ]
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      y: { min: 0, max: 100, grid: { color: '#f1f5f9' } },
      x: { grid: { display: false } }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Header */}
      <div className="card" style={{ padding: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <BarChart3 size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.45rem', fontWeight: 800 }}>Mastery Matrix & Knowledge Diagnostics</h1>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Cross-course topic proficiency ratings continuously adjusted by the Bayesian Knowledge Tracing engine.
            </p>
          </div>
        </div>
      </div>

      {/* Bar Chart Overview */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Comprehensive Topic Mastery Distribution</h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Green &ge; 75% &bull; Indigo 50-74% &bull; Rose &lt; 50%
          </span>
        </div>
        <div style={{ height: 260, position: 'relative' }}>
          <Bar data={barChartData} options={barChartOptions} />
        </div>
      </div>

      {/* Course-by-Course Matrix */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {matrix.map((c) => (
          <div key={c.course_id} className="card">
            <div className="card-header" style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem', marginBottom: '1rem' }}>
              <div>
                <span className="badge badge-proficient">{c.course_code}</span>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: '0.25rem' }}>{c.course_title}</h3>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>COURSE AVERAGE</span>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)' }}>{c.average_mastery}%</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
              {c.topics.map((t) => (
                <div 
                  key={t.topic_id}
                  style={{
                    padding: '1rem',
                    background: 'var(--bg-main)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                      <span className={`badge badge-${t.status}`}>{t.status}</span>
                      <span style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {t.mastery_score}%
                      </span>
                    </div>

                    <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.5rem', lineHeight: 1.3 }}>
                      {t.title}
                    </h4>

                    <div className="progress-container" style={{ height: 6, marginBottom: '0.75rem' }}>
                      <div 
                        className={`progress-bar ${t.mastery_score >= 70 ? 'progress-emerald' : (t.mastery_score >= 45 ? 'progress-indigo' : 'progress-rose')}`}
                        style={{ width: `${t.mastery_score}%` }} 
                      />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      <span>Attempted: {t.total_questions_attempted} Qs</span>
                      <span>Confidence: {Math.round(t.confidence_level * 100)}%</span>
                    </div>
                  </div>

                  <button
                    onClick={() => onStartQuiz(c.course_id, t.topic_id)}
                    className="btn btn-outline btn-sm"
                    style={{ marginTop: '1rem', width: '100%' }}
                  >
                    Target Practice
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}

