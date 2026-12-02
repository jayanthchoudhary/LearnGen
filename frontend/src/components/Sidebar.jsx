import React from 'react';
import { 
  LayoutDashboard, 
  BookOpen, 
  BrainCircuit, 
  Bot, 
  Flame, 
  Award, 
  AlertCircle, 
  BarChart3,
  LogOut,
  GraduationCap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ currentTab, setCurrentTab }) {
  const { user, profile, logout } = useAuth();
  const isInstructor = user?.role === 'instructor' || user?.role === 'admin';

  const navItems = [
    { id: 'dashboard', label: isInstructor ? 'Student Progress Hub' : 'Dashboard', icon: LayoutDashboard },
    { id: 'courses', label: 'Courses & PDFs', icon: BookOpen },
    { id: 'tutor', label: 'AI Socratic Tutor', icon: Bot, badge: 'RAG' },
    { id: 'quizzes', label: 'Adaptive Quizzes', icon: BrainCircuit },
    { id: 'interventions', label: 'Struggle Hub', icon: AlertCircle, badge: 'Active' },
    { id: 'analytics', label: 'Mastery Matrix', icon: BarChart3 },
  ];

  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div style={{ padding: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ 
          width: 38, 
          height: 38, 
          borderRadius: 10, 
          background: 'var(--primary-gradient)', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          boxShadow: '0 4px 12px rgba(79, 70, 229, 0.4)'
        }}>
          <GraduationCap size={22} color="#ffffff" />
        </div>
        <div>
          <h1 style={{ fontSize: '1.2rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#ffffff' }}>
            Learn<span style={{ color: '#818cf8' }}>Gen</span>
          </h1>
          <p style={{ fontSize: '0.725rem', color: '#94a3b8', fontWeight: 500 }}>Adaptive AI Learning</p>
        </div>
      </div>

      {/* Quick Profile Widget */}
      {user && (
        <div style={{ 
          margin: '1rem', 
          padding: '0.85rem 1rem', 
          background: 'rgba(255,255,255,0.04)', 
          borderRadius: 'var(--radius-md)', 
          border: '1px solid rgba(255,255,255,0.06)' 
        }}>
          {isInstructor ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                <span style={{ fontSize: '0.75rem', color: '#a5b4fc', fontWeight: 700, letterSpacing: '0.05em' }}>
                  EDUCATOR PORTAL
                </span>
                <span className="badge" style={{ background: '#7c3aed', color: '#ffffff', fontSize: '0.65rem' }}>
                  Verified
                </span>
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#ffffff' }}>
                Course Instructor
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                Full Student Progress Visibility
              </div>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>OVERALL MASTERY</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#f59e0b', fontSize: '0.8rem', fontWeight: 700 }}>
                  <Flame size={14} />
                  <span>{profile?.streaks_count || 1}d Streak</span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.35rem', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '1.35rem', fontWeight: 800, color: '#ffffff' }}>
                  {profile?.overall_mastery || 0}%
                </span>
                <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>Adaptive Calibrated</span>
              </div>
              <div className="progress-container" style={{ height: 6, background: 'rgba(255,255,255,0.1)' }}>
                <div 
                  className="progress-bar progress-indigo" 
                  style={{ width: `${Math.min(100, profile?.overall_mastery || 0)}%` }} 
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Nav List */}
      <nav className="nav-group" style={{ flex: 1, overflowY: 'auto' }}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`nav-item ${isActive ? 'active' : ''}`}
              style={{ background: isActive ? 'var(--primary)' : 'transparent', border: 'none', width: '100%', textAlign: 'left' }}
            >
              <Icon size={18} />
              <span style={{ flex: 1 }}>{item.label}</span>
              {item.badge && !isActive && (
                <span style={{ 
                  fontSize: '0.65rem', 
                  padding: '0.15rem 0.45rem', 
                  borderRadius: 6, 
                  background: item.badge === 'Active' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(99, 102, 241, 0.2)',
                  color: item.badge === 'Active' ? '#f87171' : '#a5b4fc',
                  fontWeight: 700 
                }}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User Footer */}
      <div style={{ 
        padding: '1rem', 
        borderTop: '1px solid rgba(255,255,255,0.08)', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between' 
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div style={{ 
            width: 32, 
            height: 32, 
            borderRadius: '50%', 
            background: '#312e81', 
            color: '#c7d2fe', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            fontWeight: 700,
            fontSize: '0.85rem'
          }}>
            {user?.full_name ? user.full_name[0] : 'U'}
          </div>
          <div>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#f8fafc', maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.full_name || 'User'}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'capitalize' }}>
              {user?.role || 'student'}
            </div>
          </div>
        </div>
        <button 
          onClick={logout} 
          title="Sign Out"
          style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 6, borderRadius: 6 }}
        >
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}

