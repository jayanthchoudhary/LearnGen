import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api } from './services/api';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';

// Pages
import Dashboard from './pages/Dashboard';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import StudyMaterials from './pages/StudyMaterials';
import DiagnosticTest from './pages/DiagnosticTest';
import AdaptiveQuiz from './pages/AdaptiveQuiz';
import QuizResults from './pages/QuizResults';
import AITutor from './pages/AITutor';
import Interventions from './pages/Interventions';
import ProgressAnalytics from './pages/ProgressAnalytics';
import Login from './pages/Login';
import Register from './pages/Register';

function AppContent() {
  const { isAuthenticated, loading, refreshProfile } = useAuth();
  const [authView, setAuthView] = useState('login'); // 'login' | 'register'
  const [currentTab, setCurrentTab] = useState('dashboard');
  
  // Navigation & session state
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [studyMaterialsCourseId, setStudyMaterialsCourseId] = useState(null);
  const [activeDiagnosticCourseId, setActiveDiagnosticCourseId] = useState(null);
  const [activeQuizId, setActiveQuizId] = useState(null);
  const [lastQuizResult, setLastQuizResult] = useState(null);
  const [tutorContext, setTutorContext] = useState({ courseId: null, topicId: null });

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-main)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ display: 'inline-block', width: 36, height: 36, border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
          <h2 style={{ marginTop: '1rem', fontSize: '1.1rem', fontWeight: 700 }}>Starting LearnGen...</h2>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return authView === 'login' ? (
      <Login onSwitchToRegister={() => setAuthView('register')} />
    ) : (
      <Register onSwitchToLogin={() => setAuthView('login')} />
    );
  }

  // Action handlers
  const handleStartDiagnostic = (courseId) => {
    setActiveDiagnosticCourseId(courseId);
  };

  const handleStartQuiz = async (courseId, topicId = null, quizId = null) => {
    if (quizId) {
      setActiveQuizId(quizId);
      return;
    }
    if (courseId) {
      try {
        const quiz = await api.quizzes.generateAI(courseId, topicId, 'Adaptive', 5);
        setActiveQuizId(quiz.id);
      } catch (err) {
        console.error('Quiz auto-generation failed, falling back to course view:', err);
        setSelectedCourseId(courseId);
        setCurrentTab('courses');
      }
    } else {
      setCurrentTab('courses');
    }
  };

  const handleStartReassessment = (courseId, topicId, quizId) => {
    setActiveQuizId(quizId);
  };

  const handleQuizFinish = async (result) => {
    setLastQuizResult(result);
    setActiveQuizId(null);
    setActiveDiagnosticCourseId(null);
    await refreshProfile();
    setCurrentTab('results');
  };

  const handleAskTutor = (courseId, topicId = null) => {
    setTutorContext({ courseId, topicId });
    setCurrentTab('tutor');
  };

  return (
    <div className="app-container">
      <Sidebar 
        currentTab={currentTab} 
        setCurrentTab={(tab) => {
          setCurrentTab(tab);
          setSelectedCourseId(null);
          setStudyMaterialsCourseId(null);
          setActiveDiagnosticCourseId(null);
          setActiveQuizId(null);
        }} 
      />

      <div className="main-content">
        <Topbar 
          currentTab={currentTab} 
          setCurrentTab={setCurrentTab}
          onOpenDiagnostic={() => {
            // Default to first enrolled course or course 1
            handleStartDiagnostic(selectedCourseId || 1);
          }}
        />

        <main className="page-body">
          {/* Active Diagnostic Quiz Modal / Full View */}
          {activeDiagnosticCourseId ? (
            <DiagnosticTest
              courseId={activeDiagnosticCourseId}
              onFinish={handleQuizFinish}
              onCancel={() => setActiveDiagnosticCourseId(null)}
            />
          ) : activeQuizId ? (
            /* Active Adaptive Quiz Session */
            <AdaptiveQuiz
              quizId={activeQuizId}
              onFinish={handleQuizFinish}
              onCancel={() => setActiveQuizId(null)}
            />
          ) : currentTab === 'results' && lastQuizResult ? (
            /* Quiz / Diagnostic Assessment Results */
            <QuizResults
              result={lastQuizResult}
              onDone={() => setCurrentTab('dashboard')}
              onOpenInterventions={() => setCurrentTab('interventions')}
              onRetake={() => {
                if (lastQuizResult.quiz_id) {
                  setActiveQuizId(lastQuizResult.quiz_id);
                }
              }}
            />
          ) : currentTab === 'dashboard' ? (
            <Dashboard 
              setCurrentTab={setCurrentTab}
              setSelectedCourseId={setSelectedCourseId}
              onStartQuiz={handleStartQuiz}
            />
          ) : currentTab === 'courses' ? (
            studyMaterialsCourseId ? (
              <StudyMaterials
                courseId={studyMaterialsCourseId}
                onBack={() => setStudyMaterialsCourseId(null)}
                onStartQuiz={(courseId, topicId) => {
                  setStudyMaterialsCourseId(null);
                  handleStartQuiz(courseId, topicId);
                }}
                onAskTutor={handleAskTutor}
              />
            ) : selectedCourseId ? (
              <CourseDetail
                courseId={selectedCourseId}
                onBack={() => setSelectedCourseId(null)}
                onStartQuiz={(courseId, topicId, quizId) => {
                  if (quizId) setActiveQuizId(quizId);
                  else handleStartQuiz(courseId, topicId);
                }}
                onStartDiagnostic={handleStartDiagnostic}
                onAskTutor={handleAskTutor}
                onOpenStudyMaterials={(id) => setStudyMaterialsCourseId(id)}
              />
            ) : (
              <Courses
                onSelectCourse={(id) => setSelectedCourseId(id)}
                onStartDiagnostic={handleStartDiagnostic}
                onStartQuiz={handleStartQuiz}
                onOpenStudyMaterials={(id) => {
                  setSelectedCourseId(id);
                  setStudyMaterialsCourseId(id);
                }}
              />
            )
          ) : currentTab === 'tutor' ? (
            <AITutor
              initialCourseId={tutorContext.courseId}
              initialTopicId={tutorContext.topicId}
            />
          ) : currentTab === 'quizzes' ? (
            <Courses
              onSelectCourse={(id) => setSelectedCourseId(id)}
              onStartDiagnostic={handleStartDiagnostic}
              onStartQuiz={handleStartQuiz}
            />
          ) : currentTab === 'interventions' ? (
            <Interventions
              onStartReassessment={handleStartReassessment}
            />
          ) : currentTab === 'analytics' ? (
            <ProgressAnalytics
              onStartQuiz={handleStartQuiz}
            />
          ) : (
            <Dashboard 
              setCurrentTab={setCurrentTab}
              setSelectedCourseId={setSelectedCourseId}
              onStartQuiz={handleStartQuiz}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
