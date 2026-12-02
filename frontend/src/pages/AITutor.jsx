import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  Send, 
  Sparkles, 
  BookOpen, 
  FileText, 
  HelpCircle, 
  RotateCcw,
  Lightbulb,
  ExternalLink
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function AITutor({ initialCourseId, initialTopicId }) {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState(initialCourseId || '');
  const [selectedTopicId, setSelectedTopicId] = useState(initialTopicId || '');
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      content: "Hello! I am your LearnGen Socratic AI Tutor. I'm grounded in your uploaded course materials and textbooks. What concept would you like to explore or clarify today?",
      sources: []
    }
  ]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestedPrompts, setSuggestedPrompts] = useState([]);
  const chatEndRef = useRef(null);

  useEffect(() => {
    loadCoursesAndSuggestions();
  }, [selectedCourseId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const loadCoursesAndSuggestions = async () => {
    try {
      const coursesData = await api.courses.getAll();
      setCourses(coursesData);
      
      const targetCourse = selectedCourseId || (coursesData.length > 0 ? coursesData[0].id : null);
      if (targetCourse) {
        if (!selectedCourseId) setSelectedCourseId(targetCourse);
        const suggData = await api.tutor.getSuggestions(targetCourse);
        setSuggestedPrompts(suggData.suggested_prompts || []);
      }
    } catch (err) {
      console.error('Error initializing tutor:', err);
    }
  };

  const currentCourse = courses.find(c => c.id === parseInt(selectedCourseId));

  const handleSend = async (queryToSend = null) => {
    const q = queryToSend || inputQuery;
    if (!q.trim() || !selectedCourseId || loading) return;

    const userMessage = { role: 'user', content: q };
    setMessages((prev) => [...prev, userMessage]);
    setInputQuery('');
    setLoading(true);

    try {
      // Format chat history for context
      const historyPayload = messages.map(m => ({
        role: m.role === 'ai' ? 'assistant' : 'user',
        content: m.content
      }));

      const response = await api.tutor.chat(
        parseInt(selectedCourseId),
        selectedTopicId ? parseInt(selectedTopicId) : null,
        q,
        historyPayload
      );

      const aiMessage = {
        role: 'ai',
        content: response.answer,
        sources: response.sources || [],
        followups: response.suggested_followups || []
      };

      setMessages((prev) => [...prev, aiMessage]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          content: `Error: ${err.message || 'Unable to retrieve explanation right now. Please try again.'}`,
          sources: []
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 120px)' }}>
      
      {/* Top Context Bar */}
      <div className="card" style={{ padding: '1rem 1.5rem', marginBottom: '1rem', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bot size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 800 }}>LearnGen AI Socratic Tutor</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Grounded RAG ChromaDB Intelligence</p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <select
              className="form-select"
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setSelectedTopicId('');
              }}
              style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code}: {c.title}</option>
              ))}
            </select>

            {currentCourse?.topics && currentCourse.topics.length > 0 && (
              <select
                className="form-select"
                value={selectedTopicId}
                onChange={(e) => setSelectedTopicId(e.target.value)}
                style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
              >
                <option value="">All Topics</option>
                {currentCourse.topics.map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Chat Messages Stream */}
      <div className="card" style={{ flex: 1, overflowY: 'auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {messages.map((msg, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {msg.role === 'user' ? (
              <div className="chat-bubble-user">
                <p style={{ fontSize: '0.95rem', lineHeight: 1.5 }}>{msg.content}</p>
              </div>
            ) : (
              <div className="chat-bubble-ai">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <div style={{ width: 22, height: 22, borderRadius: 6, background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Bot size={14} />
                  </div>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--primary)' }}>AI Tutor</span>
                </div>

                <div style={{ fontSize: '0.95rem', lineHeight: 1.6, color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                  {msg.content}
                </div>

                {/* Grounded RAG Document Citations */}
                {msg.sources && msg.sources.length > 0 && (
                  <div style={{ marginTop: '1.25rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-light)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                      <FileText size={13} />
                      <span>GROUNDED COURSE SOURCES</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                      {msg.sources.map((src, sIdx) => (
                        <div key={sIdx} style={{ 
                          padding: '0.4rem 0.65rem', background: 'var(--bg-main)', border: '1px solid var(--border-light)', 
                          borderRadius: 'var(--radius-sm)', fontSize: '0.75rem', color: 'var(--text-secondary)' 
                        }}>
                          📄 <strong>{src.file_name}</strong> &bull; Page {src.page} ({Math.round(src.relevance_score * 100)}% Match)
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suggested Follow-up Prompts */}
                {msg.followups && msg.followups.length > 0 && (
                  <div style={{ marginTop: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {msg.followups.map((fp, fIdx) => (
                      <button
                        key={fIdx}
                        onClick={() => handleSend(fp)}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.75rem', borderRadius: 'var(--radius-full)' }}
                      >
                        <Sparkles size={12} color="#7c3aed" />
                        <span>{fp}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="chat-bubble-ai" style={{ width: 'fit-content' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{ width: 8, height: 8, background: 'var(--primary)', borderRadius: '50%', animation: 'pulse 1s infinite' }} />
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Synthesizing explanation from course documents...</span>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Suggested Starting Prompts */}
      {messages.length === 1 && suggestedPrompts.length > 0 && (
        <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', padding: '0.75rem 0' }}>
          {suggestedPrompts.slice(0, 3).map((prompt, pIdx) => (
            <button
              key={pIdx}
              onClick={() => handleSend(prompt)}
              className="btn btn-secondary btn-sm"
              style={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}
            >
              <Lightbulb size={13} color="#f59e0b" />
              <span>{prompt}</span>
            </button>
          ))}
        </div>
      )}

      {/* Input Bar */}
      <form 
        onSubmit={(e) => { e.preventDefault(); handleSend(); }}
        style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexShrink: 0 }}
      >
        <input
          type="text"
          className="form-input"
          placeholder="Ask anything about algorithms, proof steps, complexity, or uploaded PDFs..."
          value={inputQuery}
          onChange={(e) => setInputQuery(e.target.value)}
          disabled={loading}
          style={{ padding: '0.85rem 1.25rem', fontSize: '0.95rem' }}
        />
        <button
          type="submit"
          disabled={!inputQuery.trim() || loading}
          className="btn btn-primary"
          style={{ padding: '0.85rem 1.5rem', gap: '0.4rem' }}
        >
          <Send size={16} />
          <span>Send</span>
        </button>
      </form>

    </div>
  );
}

