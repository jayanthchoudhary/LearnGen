import React, { useState } from 'react';
import { GraduationCap, UserPlus, KeyRound, ShieldAlert, BookOpen, School, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Register({ onSwitchToLogin }) {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student'); // 'student' | 'instructor'
  const [secretCode, setSecretCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (role === 'instructor' && !secretCode.trim()) {
      setError('Please enter the Instructor Secret Code to create an instructor account.');
      return;
    }

    setLoading(true);
    try {
      await register(email, password, fullName, role, role === 'instructor' ? secretCode.trim() : null);
    } catch (err) {
      const msg = typeof err === 'string' ? err : (err?.message || 'Registration failed');
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
      padding: '2rem 1.5rem'
    }}>
      <div style={{
        maxWidth: 500,
        width: '100%',
        background: '#ffffff',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-xl)',
        padding: '2.5rem',
        border: '1px solid var(--border-light)'
      }}>
        
        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            background: 'var(--primary-gradient)',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 0.75rem',
            boxShadow: '0 8px 16px rgba(79, 70, 229, 0.3)'
          }}>
            <GraduationCap size={28} />
          </div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Join Learn<span style={{ color: 'var(--primary)' }}>Gen</span>
          </h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Start your personalized adaptive learning journey
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div style={{
            padding: '0.75rem 1rem',
            background: 'var(--danger-light)',
            border: '1px solid #fecaca',
            borderRadius: 'var(--radius-md)',
            color: '#b91c1c',
            fontSize: '0.85rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem'
          }}>
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          
          {/* Account Role Selector (Segmented Cards) */}
          <div>
            <label className="form-label" style={{ marginBottom: '0.5rem', display: 'block' }}>
              Select Account Type
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              
              {/* Student Option */}
              <button
                type="button"
                onClick={() => { setRole('student'); setError(''); }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  padding: '0.85rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  border: role === 'student' ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                  background: role === 'student' ? 'var(--primary-light)' : '#ffffff',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                  position: 'relative'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: '0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: role === 'student' ? 'var(--primary)' : 'var(--text-primary)', fontWeight: 700, fontSize: '0.9rem' }}>
                    <BookOpen size={16} />
                    <span>Student</span>
                  </div>
                  {role === 'student' && (
                    <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Check size={12} />
                    </div>
                  )}
                </div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>
                  Learn, study PDFs, take adaptive quizzes
                </span>
              </button>

              {/* Instructor Option */}
              <button
                type="button"
                onClick={() => { setRole('instructor'); setError(''); }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  padding: '0.85rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  border: role === 'instructor' ? '2px solid #7c3aed' : '1px solid var(--border-light)',
                  background: role === 'instructor' ? '#f5f3ff' : '#ffffff',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                  position: 'relative'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: '0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: role === 'instructor' ? '#7c3aed' : 'var(--text-primary)', fontWeight: 700, fontSize: '0.9rem' }}>
                    <School size={16} />
                    <span>Instructor</span>
                  </div>
                  {role === 'instructor' && (
                    <div style={{ width: 18, height: 18, borderRadius: '50%', background: '#7c3aed', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Check size={12} />
                    </div>
                  )}
                </div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>
                  Create courses, upload study material & syllabus
                </span>
              </button>

            </div>
          </div>

          {/* Instructor Secret Code Input (Visible ONLY when Instructor is selected) */}
          {role === 'instructor' && (
            <div style={{
              background: '#f8fafc',
              border: '1px solid #c4b5fd',
              borderRadius: 'var(--radius-md)',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <KeyRound size={16} color="#7c3aed" />
                <label className="form-label" style={{ marginBottom: 0, fontWeight: 700, color: '#4c1d95', fontSize: '0.85rem' }}>
                  Instructor Authorization Secret Code *
                </label>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                Only authorized instructors with the secret code can create an instructor account.
              </p>
              <div style={{ position: 'relative' }}>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Enter secret code (e.g. INSTRUCTOR2026)"
                  value={secretCode}
                  onChange={(e) => setSecretCode(e.target.value)}
                  style={{
                    borderColor: '#a78bfa',
                    paddingRight: '2.5rem',
                    fontFamily: 'monospace',
                    fontSize: '0.9rem',
                    letterSpacing: '0.05em'
                  }}
                  required={role === 'instructor'}
                />
                <KeyRound size={16} color="#8b5cf6" style={{ position: 'absolute', right: 12, top: 12 }} />
              </div>
              <span style={{ fontSize: '0.7rem', color: '#6d28d9', fontStyle: 'italic' }}>
                Tip: Contact your institution administrator if you don't have the secret code.
              </span>
            </div>
          )}

          {/* Full Name */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Full Name</label>
            <input
              type="text"
              className="form-input"
              placeholder={role === 'instructor' ? 'e.g. Dr. Sarah Miller' : 'e.g. Alex Chen'}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          {/* Email Address */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="form-input"
              placeholder={role === 'instructor' ? 'instructor@university.edu' : 'alex@university.edu'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          {/* Password */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Password (Min. 6 characters)</label>
            <input
              type="password"
              className="form-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{
              width: '100%',
              marginTop: '0.5rem',
              gap: '0.5rem',
              background: role === 'instructor' ? 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)' : undefined
            }}
          >
            <UserPlus size={16} />
            <span>
              {loading
                ? 'Creating Account...'
                : (role === 'instructor' ? 'Create Instructor Account' : 'Create Student Account')}
            </span>
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Already have an account?{' '}
          <button
            onClick={onSwitchToLogin}
            style={{ background: 'transparent', border: 'none', color: 'var(--primary)', fontWeight: 700, cursor: 'pointer' }}
          >
            Sign In
          </button>
        </div>

      </div>
    </div>
  );
}
