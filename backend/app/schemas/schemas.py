from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import List, Optional, Dict, Any
from datetime import datetime

# --- Auth Schemas ---
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2)
    role: Optional[str] = "student"
    secret_code: Optional[str] = None

class UserLogin(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]

class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

# --- Learner Profile Schemas ---
class LearnerProfileResponse(BaseModel):
    id: int
    user_id: int
    preferred_difficulty: str
    overall_mastery: float
    target_goal: str
    learning_style: str
    streaks_count: int
    total_quizzes_taken: int
    total_time_spent_seconds: int

    model_config = ConfigDict(from_attributes=True)

class LearnerProfileUpdate(BaseModel):
    preferred_difficulty: Optional[str] = None
    target_goal: Optional[str] = None
    learning_style: Optional[str] = None

# --- Course & Topic Schemas ---
class TopicBase(BaseModel):
    title: str
    description: Optional[str] = None
    order_index: int = 0
    estimated_minutes: int = 30
    key_concepts: List[str] = []

class TopicCreate(BaseModel):
    title: str
    description: Optional[str] = None
    estimated_minutes: int = 30
    key_concepts: List[str] = []

class TopicResponse(TopicBase):
    id: int
    course_id: int
    mastery_score: Optional[float] = 0.0
    status: Optional[str] = "novice"

    model_config = ConfigDict(from_attributes=True)

class CourseCreate(BaseModel):
    title: str
    code: str
    description: Optional[str] = None
    category: str = "Computer Science"
    difficulty_level: str = "Intermediate"

class CourseResponse(BaseModel):
    id: int
    title: str
    code: str
    description: Optional[str] = None
    category: str
    difficulty_level: str
    is_published: bool
    topics_count: Optional[int] = 0
    enrolled: Optional[bool] = False
    average_mastery: Optional[float] = 0.0
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class CourseDetailResponse(CourseResponse):
    topics: List[TopicResponse] = []
    documents: List[Dict[str, Any]] = []

# --- Question & Quiz Schemas ---
class QuestionResponse(BaseModel):
    id: int
    quiz_id: Optional[int] = None
    topic_id: int
    text: str
    question_type: str
    options: List[str]
    difficulty: str
    points: int

    model_config = ConfigDict(from_attributes=True)

class QuestionDetailResponse(QuestionResponse):
    correct_answer: str
    explanation: Optional[str] = None

class QuizResponse(BaseModel):
    id: int
    course_id: int
    topic_id: Optional[int] = None
    title: str
    description: Optional[str] = None
    quiz_type: str
    difficulty: str
    total_questions: int
    time_limit_minutes: int
    is_generated_by_ai: bool
    questions: Optional[List[QuestionResponse]] = []

    model_config = ConfigDict(from_attributes=True)

class QuizCreateAI(BaseModel):
    course_id: int
    topic_id: Optional[int] = None
    title: Optional[str] = None
    difficulty: str = "Adaptive"  # Easy, Medium, Hard, Adaptive
    num_questions: int = Field(5, ge=1, le=15)
    use_rag_context: bool = True

class QuestionCreateItem(BaseModel):
    text: str
    options: List[str] = Field(..., min_length=2)
    correct_answer: str
    explanation: Optional[str] = None
    difficulty: str = "Medium"
    points: int = 10

class QuizCreateCustom(BaseModel):
    course_id: int
    topic_id: Optional[int] = None
    title: str
    description: Optional[str] = None
    difficulty: str = "Medium"
    time_limit_minutes: int = 15
    questions: List[QuestionCreateItem] = []

# --- Attempt & Submission Schemas ---
class AnswerSubmission(BaseModel):
    question_id: int
    selected_answer: str
    response_time_seconds: float = 0.0

class QuizSubmitRequest(BaseModel):
    quiz_id: int
    answers: List[AnswerSubmission]
    total_time_seconds: Optional[int] = 0

class ScoreResult(BaseModel):
    question_id: int
    question_text: str
    selected_answer: str
    correct_answer: str
    is_correct: bool
    explanation: Optional[str] = None
    response_time_seconds: float
    points_awarded: int

class QuizResultResponse(BaseModel):
    attempt_id: int
    quiz_id: int
    quiz_title: str
    score: float
    total_points: int
    percentage: float
    total_time_seconds: int
    difficulty_level: str
    scores: List[ScoreResult]
    mastery_updates: List[Dict[str, Any]]
    struggle_detected: bool
    new_interventions: List[Dict[str, Any]] = []

# --- Topic Mastery & Analytics Schemas ---
class TopicMasteryResponse(BaseModel):
    id: int
    topic_id: int
    topic_title: str
    course_id: int
    course_title: str
    mastery_score: float
    confidence_level: float
    total_questions_attempted: int
    correct_count: int
    average_response_time: float
    status: str
    last_assessed_at: datetime

    model_config = ConfigDict(from_attributes=True)

class DashboardAnalytics(BaseModel):
    overall_mastery: float
    total_quizzes_taken: int
    total_time_spent_seconds: int
    streaks_count: int
    enrolled_courses_count: int
    topics_mastered_count: int
    active_interventions_count: int
    recent_attempts: List[Dict[str, Any]]
    weak_topics: List[Dict[str, Any]]
    mastery_by_topic: List[Dict[str, Any]]
    performance_trajectory: List[Dict[str, Any]]
    recommended_activities: List[Dict[str, Any]]

# --- Intervention Schemas ---
class InterventionResponse(BaseModel):
    id: int
    user_id: int
    topic_id: int
    topic_title: str
    course_id: int
    trigger_reason: str
    intervention_type: str
    content: Dict[str, Any]
    is_resolved: bool
    reassessment_quiz_id: Optional[int] = None
    created_at: datetime
    resolved_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class InterventionResolveRequest(BaseModel):
    intervention_id: int
    feedback: Optional[str] = None

# --- Tutor & Chat Schemas ---
class TutorQuery(BaseModel):
    course_id: int
    topic_id: Optional[int] = None
    query: str
    chat_history: Optional[List[Dict[str, str]]] = []

class TutorResponse(BaseModel):
    answer: str
    sources: List[Dict[str, Any]] = []
    suggested_followups: List[str] = []
    pedagogical_mode: str = "socratic"
