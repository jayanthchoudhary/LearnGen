# LearnGen - AI-Powered Adaptive Learning Platform

LearnGen is a full-stack, enterprise-grade adaptive learning and cognitive mastery platform. It combines Bayesian Knowledge Tracing (BKT), automated struggle detection, personalized remedial flashcard interventions, Retrieval-Augmented Generation (RAG) with LangChain and ChromaDB, and an interactive Socratic AI tutor.

---

## 🏛 Architecture Overview

```
                      ┌───────────────────────────────────────────────┐
                      │             React + Vite Frontend             │
                      │  Dashboard, Adaptive Quizzes, RAG Tutor,      │
                      │  Struggle Hub, Placement Exams & Analytics    │
                      └──────────────────────┬────────────────────────┘
                                             │ REST API / JWT
                                             ▼
                      ┌───────────────────────────────────────────────┐
                      │               FastAPI Backend                 │
                      │  Endpoints for Auth, Courses, Assessment,     │
                      │  Tutor, RAG Ingestion, Analytics, Interventions│
                      └───────┬──────────────┬──────────────┬─────────┘
                              │              │              │
                              ▼              ▼              ▼
                   ┌──────────────┐   ┌──────────────┐   ┌────────────────┐
                   │  PostgreSQL  │   │   ChromaDB   │   │   LLM Engine   │
                   │  or SQLite3  │   │ Vector Store │   │ Google Gemini  │
                   │ (SQLAlchemy) │   │ (LangChain)  │   │  or OpenAI API │
                   └──────────────┘   └──────────────┘   └────────────────┘
```

---

## 🚀 Key Features

1. **Normalized Database & Knowledge Models**
   - 11 normalized models: `users`, `learner_profiles`, `courses`, `course_enrollments`, `topics`, `course_documents`, `quizzes`, `questions`, `attempts`, `scores`, `topic_mastery`, `learning_history`, `interventions`.
   - Complete relationships, indexes, unique constraints, and Alembic database migrations.
   - Dual database support: **PostgreSQL** in production or **SQLite** for instant zero-dependency local running.

2. **Adaptive Learning Engine**
   - **Continuous Mastery Updating**: Uses exponential Bayesian smoothing considering question difficulty weights (`Easy: 0.8`, `Medium: 1.0`, `Hard: 1.3`) and response speed bonuses/penalties.
   - **Struggle Detection**: Triggers when mastery falls below 55%, when recent failure streaks occur, or when deliberation time on incorrect answers signals deep conceptual hesitation.
   - **Targeted Interventions**: Automatically generates remedial summary notes, 3D interactive flashcards, and links a targeted reassessment quiz to recover mastery.
   - **Dynamic Calibration**: Automatically serves appropriate question difficulty (`Easy`, `Medium`, `Hard`) matching the learner's current mastery tier.

3. **RAG & Educational Material Ingestion**
   - Ingests educational PDFs via `pypdf` and LangChain's `RecursiveCharacterTextSplitter`.
   - Semantic vector embeddings stored persistently in **ChromaDB**.
   - Context-grounded retrieval with source citations (document name, page number, relevance match).

4. **Socratic AI Tutor & Dynamic Quiz Generator**
   - Socratic dialog prompting that guides learners through algorithmic thinking without giving away direct answers.
   - Generates multi-tiered multiple choice questions with distractors and pedagogical explanations on demand.
   - Supports Google Gemini API (`gemini-2.5-flash`), OpenAI, and a built-in pedagogical heuristic fallback when offline.

5. **Modern React User Interface**
   - Clean, high-performance UI styled with custom CSS and Lucide icons.
   - Real-time diagnostic placement tests with countdown timers.
   - Interactive 3D flip flashcards for remedial study.
   - Live analytics charts powered by Chart.js (radar, trajectory line, mastery distribution).
   - Celebration confetti on reaching high topic mastery.

---

## 🛠 Quickstart Guide (Windows PowerShell)

### Prerequisites
- Python 3.10+ (Tested up to Python 3.14)
- Node.js 18+ and npm

---

### Step 1: Clone and Set Up Virtual Environment

Open **Windows PowerShell** in the project directory:

```powershell
# 1. Create Python virtual environment
python -m venv venv

# 2. Activate virtual environment
.\venv\Scripts\Activate.ps1

# 3. Upgrade pip and install backend dependencies
python -m pip install -r backend/requirements.txt
```

---

### Step 2: Environment Configuration

Copy the example environment file:

```powershell
Copy-Item .env.example .env
```

Review the `.env` settings:
```ini
DATABASE_URL=sqlite:///./learngen.db
SECRET_KEY=learngen-super-secure-production-ready-jwt-secret-key-2026-change-in-prod
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440

# Optional: Add your Google Gemini or OpenAI API Key for live cloud LLM inference
GEMINI_API_KEY=
OPENAI_API_KEY=
DEFAULT_LLM_PROVIDER=gemini
LLM_MODEL_NAME=gemini-2.5-flash

CHROMA_PERSIST_DIRECTORY=./chroma_db
UPLOAD_DIR=./uploads
```
*(If no API key is specified, LearnGen's built-in pedagogical RAG heuristic generator runs seamlessly offline with 100% operational functionality).*

---

### Step 3: Run Database Migrations & Seed Data

```powershell
# Run Alembic migrations to create all database tables
.\venv\Scripts\alembic upgrade head

# Seed initial courses, topics, diagnostic questions, and learner history
.\venv\Scripts\python backend/seed.py
```

---

### Step 4: Install Frontend Dependencies

```powershell
cd frontend
npm install
npm run build
cd ..
```

---

### Step 5: Start the Platform

Run the backend and frontend in separate PowerShell windows:

#### Terminal 1: Backend API (FastAPI)
```powershell
.\venv\Scripts\Activate.ps1
uvicorn backend.app.main:app --reload --port 8000
```
*API will be live at `http://127.0.0.1:8000` (Interactive Swagger docs at `http://127.0.0.1:8000/docs`).*

#### Terminal 2: Frontend (React + Vite)
```powershell
cd frontend
npm run dev
```
*Frontend will be live at `http://localhost:5173`.*

---

## 🔑 Pre-Seeded Demo Accounts

You can sign in with the one-click demo buttons on the login page or enter credentials manually:

| Role | Email | Password | Pre-loaded Context |
| :--- | :--- | :--- | :--- |
| **Student** | `student@learngen.ai` | `LearnGen123!` | Alex Chen (Enrolled in DSA & ML, 68% Mastery, Active Struggle Intervention in Dynamic Programming) |
| **Instructor** | `instructor@learngen.ai` | `LearnGen123!` | Dr. Sarah Miller (Course creator permissions) |

---

## 🧪 Running Automated Tests

Run the full pytest suite:

```powershell
.\venv\Scripts\pytest backend/tests -v
```

All 12 test suites cover:
- **`test_adaptive_engine.py`**: Mathematical question performance, Bayesian mastery update, status categorization, struggle detection, and dynamic difficulty selection.
- **`test_auth.py`**: User registration, password verification, profile updates, and JWT security.
- **`test_courses_quizzes.py`**: Course catalog, enrollment, quiz attempts, dynamic scoring, and AI question generation.
- **`test_rag_tutor.py`**: Socratic chat responses, ChromaDB document retrieval, and prompt suggestions.

---

## 📂 Project Structure

```
CIS/
├── alembic.ini                   # Alembic migration configuration
├── .env.example                  # Environment template
├── .gitignore                    # Git ignore file
├── package.json                  # Root npm scripts
├── README.md                     # Documentation
├── backend/
│   ├── alembic.ini
│   ├── requirements.txt          # Python dependencies
│   ├── seed.py                   # Realistic seed data script
│   ├── app/
│   │   ├── main.py               # FastAPI entry point & CORS
│   │   ├── api/                  # REST API route handlers
│   │   │   ├── auth.py           # Register, login, profile
│   │   │   ├── courses.py        # Catalog, enrollment, PDF upload
│   │   │   ├── diagnostic.py     # Course placement tests
│   │   │   ├── quizzes.py        # Adaptive assessment & AI generator
│   │   │   ├── analytics.py      # Mastery matrix & dashboard stats
│   │   │   ├── interventions.py  # Struggle hub & flashcards
│   │   │   └── tutor.py          # Grounded AI tutor chat
│   │   ├── core/
│   │   │   ├── config.py         # Settings & environment parser
│   │   │   ├── database.py       # SQLAlchemy engine & session
│   │   │   └── security.py       # Bcrypt & JWT verification
│   │   ├── models/
│   │   │   └── models.py         # 11 normalized database models
│   │   ├── schemas/
│   │   │   └── schemas.py        # Pydantic schemas
│   │   └── services/
│   │       ├── adaptive_engine.py# Knowledge tracing & struggle detection
│   │       ├── rag_service.py    # PDF chunking & ChromaDB vectorstore
│   │       └── llm_service.py    # LLM adapter & heuristic fallback
│   ├── migrations/               # Alembic version migrations
│   └── tests/                    # Pytest test suite
└── frontend/
    ├── package.json              # React dependencies
    ├── vite.config.js            # Vite proxy & server configuration
    └── src/
        ├── App.jsx               # Navigation & view router
        ├── index.css             # Design system styling
        ├── context/              # AuthContext & token management
        ├── services/             # API client methods
        ├── components/           # Sidebar & Topbar
        └── pages/                # Dashboard, Courses, Diagnostic,
                                  # Quiz, Results, Tutor, Interventions,
                                  # Analytics, Login, Register
```

---

## 🛡 Security & Best Practices
- **Password Hashing**: Direct `bcrypt` salting with 12 rounds.
- **Authorization**: OAuth2 Bearer JWT tokens with standard 24-hour expiration.
- **Input Validation**: Strict Pydantic models for all API requests.
- **Document Protection**: PDF file type validation and size limits (15MB max).
- **Environment Isolation**: API secrets stored in `.env`, never exposed to client-side code.

