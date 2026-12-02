const API_BASE = '/api';

function getAuthHeader() {
  const token = localStorage.getItem('learngen_token');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
}

async function request(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeader(),
    ...options.headers,
  };

  // If uploading FormData, delete Content-Type to allow browser boundary setting
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (err) {
    throw new Error('Unable to connect to backend server. Please verify the backend is running at http://127.0.0.1:8000.');
  }

  if (response.status === 401) {
    // If unauthorized, clear token if expired
    if (!endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
      localStorage.removeItem('learngen_token');
      localStorage.removeItem('learngen_user');
      window.dispatchEvent(new Event('auth_change'));
    }
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    let errorMsg = 'An error occurred';
    if (typeof data.detail === 'string') {
      errorMsg = data.detail;
    } else if (Array.isArray(data.detail)) {
      errorMsg = data.detail.map((d) => d.msg || (typeof d === 'string' ? d : JSON.stringify(d))).join(', ');
    } else if (data.detail && typeof data.detail === 'object') {
      errorMsg = data.detail.msg || JSON.stringify(data.detail);
    } else if (typeof data === 'string' && data.length > 0) {
      errorMsg = data;
    } else if (data.message) {
      errorMsg = data.message;
    } else if (response.status === 504 || response.status === 502) {
      errorMsg = 'Backend server timeout or unavailable. Please ensure the backend is running on port 8000.';
    } else if (response.statusText) {
      errorMsg = `${response.status}: ${response.statusText}`;
    }
    throw new Error(errorMsg);
  }

  return data;
}

export const api = {
  // Auth
  auth: {
    login: (email, password) =>
      request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    register: (email, password, full_name, role = 'student', secret_code = null) =>
      request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, full_name, role, secret_code }),
      }),
    getMe: () => request('/auth/me'),
    updateProfile: (profileData) =>
      request('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(profileData),
      }),
  },

  // Courses
  courses: {
    getAll: () => request('/courses'),
    getEnrolled: () => request('/courses/enrolled'),
    getDetail: (id) => request(`/courses/${id}`),
    create: (courseData) =>
      request('/courses', {
        method: 'POST',
        body: JSON.stringify(courseData),
      }),
    enroll: (courseId) =>
      request(`/courses/${courseId}/enroll`, {
        method: 'POST',
      }),
    uploadPdf: (courseId, file, topicId = null) => {
      const formData = new FormData();
      formData.append('file', file);
      if (topicId) formData.append('topic_id', topicId);
      return request(`/courses/${courseId}/upload-pdf`, {
        method: 'POST',
        body: formData,
      });
    },
    createTopic: (courseId, topicData) =>
      request(`/courses/${courseId}/topics`, {
        method: 'POST',
        body: JSON.stringify(topicData),
      }),
  },

  // Diagnostic
  diagnostic: {
    getCourseDiagnostic: (courseId) => request(`/diagnostic/course/${courseId}`),
    submit: (quizId, answers, totalTimeSeconds) =>
      request('/diagnostic/submit', {
        method: 'POST',
        body: JSON.stringify({
          quiz_id: quizId,
          answers,
          total_time_seconds: totalTimeSeconds,
        }),
      }),
  },

  // Quizzes & Adaptive Assessment
  quizzes: {
    getQuizzes: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return request(`/quizzes${q ? `?${q}` : ''}`);
    },
    getQuiz: (id) => request(`/quizzes/${id}`),
    generateAI: (courseId, topicId = null, difficulty = 'Adaptive', numQuestions = 5) =>
      request('/quizzes/generate-ai', {
        method: 'POST',
        body: JSON.stringify({
          course_id: courseId,
          topic_id: topicId,
          difficulty,
          num_questions: numQuestions,
          use_rag_context: true,
        }),
      }),
    createCustom: (quizData) =>
      request('/quizzes/custom', {
        method: 'POST',
        body: JSON.stringify(quizData),
      }),
    submit: (quizId, answers, totalTimeSeconds) =>
      request('/quizzes/submit', {
        method: 'POST',
        body: JSON.stringify({
          quiz_id: quizId,
          answers,
          total_time_seconds: totalTimeSeconds,
        }),
      }),
    getAttempt: (attemptId) => request(`/quizzes/attempt/${attemptId}`),
  },

  // Analytics
  analytics: {
    getDashboard: () => request('/analytics/dashboard'),
    getInstructorDashboard: () => request('/analytics/instructor-dashboard'),
    getMasteryMatrix: () => request('/analytics/mastery-matrix'),
    getWeakTopics: () => request('/analytics/weak-topics'),
  },

  // Interventions
  interventions: {
    getAll: (isResolved = null) => {
      const query = isResolved !== null ? `?is_resolved=${isResolved}` : '';
      return request(`/interventions${query}`);
    },
    getDetail: (id) => request(`/interventions/${id}`),
    resolve: (id, feedback = null) =>
      request(`/interventions/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ feedback }),
      }),
  },

  // Tutor
  tutor: {
    chat: (courseId, topicId, query, chatHistory = []) =>
      request('/tutor/chat', {
        method: 'POST',
        body: JSON.stringify({
          course_id: courseId,
          topic_id: topicId,
          query,
          chat_history: chatHistory,
        }),
      }),
    getSuggestions: (courseId = null) => {
      const q = courseId ? `?course_id=${courseId}` : '';
      return request(`/tutor/suggestions${q}`);
    },
  },

  // Study Materials
  studyMaterials: {
    getCourse: (courseId) => request(`/study-materials/${courseId}`),
    servePdf: (courseId, documentId) => {
      const token = localStorage.getItem('learngen_token');
      const base = `${API_BASE}/study-materials/${courseId}/serve/${documentId}`;
      return token ? `${base}?token=${encodeURIComponent(token)}` : base;
    },
    fetchPdfBlob: async (courseId, documentId) => {
      const token = localStorage.getItem('learngen_token');
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      const response = await fetch(`${API_BASE}/study-materials/${courseId}/serve/${documentId}`, {
        headers,
      });
      if (!response.ok) {
        let errDetail = 'Failed to load document';
        try {
          const data = await response.json();
          errDetail = data.detail || data.message || errDetail;
        } catch {
          errDetail = `${response.status} ${response.statusText}`;
        }
        throw new Error(errDetail);
      }
      return await response.blob();
    },
    updateProgress: (courseId, documentId, lastPageRead, totalPages) =>
      request(
        `/study-materials/${courseId}/progress/${documentId}?last_page_read=${lastPageRead}&total_pages=${totalPages}`,
        { method: 'POST' }
      ),
    markComplete: (courseId, documentId) =>
      request(`/study-materials/${courseId}/complete/${documentId}`, { method: 'POST' }),
  },
};

