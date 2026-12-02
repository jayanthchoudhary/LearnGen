from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from backend.app.core.database import get_db
from backend.app.core.security import get_current_user, get_current_active_instructor
from backend.app.models.models import (
    Course, Topic, Quiz, Question, Attempt, Score, TopicMastery, User, LearningHistory, Intervention
)
from backend.app.schemas.schemas import (
    QuizResponse, QuestionResponse, QuizCreateAI, QuizCreateCustom, QuizSubmitRequest, QuizResultResponse, ScoreResult
)
from backend.app.services.adaptive_engine import AdaptiveEngine, utcnow
from backend.app.services.rag_service import rag_service
from backend.app.services.llm_service import llm_service

router = APIRouter(prefix="/quizzes", tags=["Quizzes & Adaptive Assessment"])

@router.get("", response_model=List[QuizResponse])
def get_quizzes(
    course_id: Optional[int] = None,
    topic_id: Optional[int] = None,
    quiz_type: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(Quiz)
    if course_id:
        query = query.filter(Quiz.course_id == course_id)
    if topic_id:
        query = query.filter(Quiz.topic_id == topic_id)
    if quiz_type:
        query = query.filter(Quiz.quiz_type == quiz_type)

    quizzes = query.order_by(Quiz.created_at.desc()).all()
    return quizzes

@router.get("/{quiz_id}", response_model=QuizResponse)
def get_quiz(
    quiz_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    quiz = db.query(Quiz).filter_by(id=quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    questions_out = [
        QuestionResponse(
            id=q.id,
            quiz_id=q.quiz_id,
            topic_id=q.topic_id,
            text=q.text,
            question_type=q.question_type,
            options=q.options,
            difficulty=q.difficulty,
            points=q.points
        )
        for q in quiz.questions
    ]

    return QuizResponse(
        id=quiz.id,
        course_id=quiz.course_id,
        topic_id=quiz.topic_id,
        title=quiz.title,
        description=quiz.description,
        quiz_type=quiz.quiz_type,
        difficulty=quiz.difficulty,
        total_questions=len(questions_out),
        time_limit_minutes=quiz.time_limit_minutes,
        is_generated_by_ai=quiz.is_generated_by_ai,
        questions=questions_out
    )

@router.post("/custom", response_model=QuizResponse)
def create_custom_quiz(
    req: QuizCreateCustom,
    current_user: User = Depends(get_current_active_instructor),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter_by(id=req.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    topic = None
    if req.topic_id:
        topic = db.query(Topic).filter_by(id=req.topic_id, course_id=course.id).first()
        if not topic:
            raise HTTPException(status_code=404, detail="Topic not found in this course")

    quiz = Quiz(
        course_id=course.id,
        topic_id=topic.id if topic else None,
        title=req.title.strip(),
        description=req.description.strip() if req.description else None,
        quiz_type="practice",
        difficulty=req.difficulty,
        total_questions=len(req.questions),
        time_limit_minutes=req.time_limit_minutes,
        is_generated_by_ai=False,
        created_at=utcnow()
    )
    db.add(quiz)
    db.flush()

    # Default topic for questions if none provided on quiz
    default_topic_id = topic.id if topic else (course.topics[0].id if course.topics else 1)

    questions_out = []
    for q_item in req.questions:
        q = Question(
            quiz_id=quiz.id,
            topic_id=default_topic_id,
            text=q_item.text.strip(),
            question_type="mcq",
            options=q_item.options,
            correct_answer=q_item.correct_answer.strip(),
            explanation=q_item.explanation.strip() if q_item.explanation else None,
            difficulty=q_item.difficulty or req.difficulty,
            points=q_item.points or 10,
            created_at=utcnow()
        )
        db.add(q)
        db.flush()

        questions_out.append(QuestionResponse(
            id=q.id,
            quiz_id=q.quiz_id,
            topic_id=q.topic_id,
            text=q.text,
            question_type=q.question_type,
            options=q.options,
            difficulty=q.difficulty,
            points=q.points
        ))

    db.commit()
    db.refresh(quiz)

    return QuizResponse(
        id=quiz.id,
        course_id=quiz.course_id,
        topic_id=quiz.topic_id,
        title=quiz.title,
        description=quiz.description,
        quiz_type=quiz.quiz_type,
        difficulty=quiz.difficulty,
        total_questions=len(questions_out),
        time_limit_minutes=quiz.time_limit_minutes,
        is_generated_by_ai=quiz.is_generated_by_ai,
        questions=questions_out
    )

@router.post("/generate-ai", response_model=QuizResponse)
def generate_ai_quiz(
    req: QuizCreateAI,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter_by(id=req.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    topic = None
    if req.topic_id:
        topic = db.query(Topic).filter_by(id=req.topic_id).first()
    elif course.topics:
        # Default to first topic or determine based on learner's lowest mastery topic
        lowest_tm = db.query(TopicMastery).filter(
            TopicMastery.user_id == current_user.id,
            TopicMastery.topic_id.in_([t.id for t in course.topics])
        ).order_by(TopicMastery.mastery_score.asc()).first()
        if lowest_tm:
            topic = db.query(Topic).filter_by(id=lowest_tm.topic_id).first()
        else:
            topic = course.topics[0]

    topic_title = topic.title if topic else "General Principles"
    topic_id = topic.id if topic else None

    # Determine adaptive difficulty if requested
    chosen_difficulty = req.difficulty
    if chosen_difficulty == "Adaptive":
        chosen_difficulty = AdaptiveEngine.select_adaptive_difficulty(db, current_user.id, topic_id)

    # Fetch context from course RAG vectorstore
    context_chunks = []
    if req.use_rag_context:
        context_chunks = rag_service.query_context(
            course_id=course.id,
            query=f"{topic_title} fundamentals, concepts, algorithms",
            top_k=4,
            topic_id=topic_id
        )

    # Call LLM Service
    generated_questions = llm_service.generate_adaptive_quiz(
        course_title=course.title,
        topic_title=topic_title,
        difficulty=chosen_difficulty,
        num_questions=req.num_questions,
        context_chunks=context_chunks
    )

    # Create Quiz in DB
    title = req.title or f"AI Adaptive Quiz: {topic_title} ({chosen_difficulty})"
    quiz = Quiz(
        course_id=course.id,
        topic_id=topic_id,
        title=title,
        description=f"AI-generated adaptive practice targeting {topic_title} at {chosen_difficulty} difficulty level.",
        quiz_type="practice",
        difficulty=chosen_difficulty,
        total_questions=len(generated_questions),
        time_limit_minutes=max(5, len(generated_questions) * 2),
        is_generated_by_ai=True,
        created_at=utcnow()
    )
    db.add(quiz)
    db.flush()

    # Save questions
    questions_out = []
    for gq in generated_questions:
        q = Question(
            quiz_id=quiz.id,
            topic_id=topic_id or (course.topics[0].id if course.topics else 1),
            text=gq["text"],
            question_type=gq.get("question_type", "mcq"),
            options=gq["options"],
            correct_answer=gq["correct_answer"],
            explanation=gq.get("explanation", ""),
            difficulty=gq.get("difficulty", chosen_difficulty),
            points=gq.get("points", 10),
            created_at=utcnow()
        )
        db.add(q)
        db.flush()

        questions_out.append(QuestionResponse(
            id=q.id,
            quiz_id=q.quiz_id,
            topic_id=q.topic_id,
            text=q.text,
            question_type=q.question_type,
            options=q.options,
            difficulty=q.difficulty,
            points=q.points
        ))

    db.commit()

    return QuizResponse(
        id=quiz.id,
        course_id=quiz.course_id,
        topic_id=quiz.topic_id,
        title=quiz.title,
        description=quiz.description,
        quiz_type=quiz.quiz_type,
        difficulty=quiz.difficulty,
        total_questions=len(questions_out),
        time_limit_minutes=quiz.time_limit_minutes,
        is_generated_by_ai=True,
        questions=questions_out
    )

@router.post("/submit", response_model=QuizResultResponse)
def submit_quiz_attempt(
    sub_in: QuizSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    quiz = db.query(Quiz).filter_by(id=sub_in.quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    q_ids = [a.question_id for a in sub_in.answers]
    questions_map = {q.id: q for q in db.query(Question).filter(Question.id.in_(q_ids)).all()}

    earned_points = 0
    total_possible_points = 0
    scores_list: List[ScoreResult] = []
    responses_by_topic: Dict[int, List[Dict[str, Any]]] = {}

    attempt = Attempt(
        user_id=current_user.id,
        quiz_id=quiz.id,
        status="completed",
        started_at=utcnow(),
        completed_at=utcnow(),
        total_time_seconds=sub_in.total_time_seconds,
        difficulty_level=quiz.difficulty
    )
    db.add(attempt)
    db.flush()

    for ans in sub_in.answers:
        q = questions_map.get(ans.question_id)
        if not q:
            continue

        is_correct = ans.selected_answer.strip().lower() == q.correct_answer.strip().lower()
        pts = q.points if is_correct else 0
        earned_points += pts
        total_possible_points += q.points

        score_rec = Score(
            attempt_id=attempt.id,
            question_id=q.id,
            user_id=current_user.id,
            selected_answer=ans.selected_answer,
            is_correct=is_correct,
            response_time_seconds=ans.response_time_seconds,
            points_awarded=pts
        )
        db.add(score_rec)

        scores_list.append(ScoreResult(
            question_id=q.id,
            question_text=q.text,
            selected_answer=ans.selected_answer,
            correct_answer=q.correct_answer,
            is_correct=is_correct,
            explanation=q.explanation,
            response_time_seconds=ans.response_time_seconds,
            points_awarded=pts
        ))

        if q.topic_id not in responses_by_topic:
            responses_by_topic[q.topic_id] = []
        responses_by_topic[q.topic_id].append({
            "is_correct": is_correct,
            "difficulty": q.difficulty,
            "response_time_seconds": ans.response_time_seconds
        })

    percentage = round((earned_points / max(1, total_possible_points)) * 100.0, 1)
    attempt.score = earned_points
    attempt.total_points = total_possible_points
    attempt.percentage = percentage

    # Update Topic Masteries via Adaptive Engine
    mastery_updates = []
    struggle_detected = False
    new_interventions = []

    for topic_id, res_list in responses_by_topic.items():
        tm = AdaptiveEngine.update_topic_mastery(db, current_user.id, topic_id, res_list)
        topic = db.query(Topic).filter_by(id=topic_id).first()
        mastery_updates.append({
            "topic_id": topic_id,
            "topic_title": topic.title if topic else "Topic",
            "mastery_score": tm.mastery_score,
            "status": tm.status
        })

        # Check struggle detection
        intervention = AdaptiveEngine.evaluate_struggle_and_create_interventions(
            db, current_user.id, topic_id, tm, res_list
        )
        if intervention:
            struggle_detected = True
            new_interventions.append({
                "intervention_id": intervention.id,
                "topic_id": topic_id,
                "topic_title": topic.title if topic else "Topic",
                "trigger_reason": intervention.trigger_reason
            })

    # If this was a reassessment quiz, check if intervention is resolved
    AdaptiveEngine.resolve_intervention_if_eligible(
        db, current_user.id, quiz, attempt, percentage
    )

    # Update Learner Profile Stats
    AdaptiveEngine.update_learner_profile_aggregates(db, current_user.id, sub_in.total_time_seconds)

    # Log learning history
    history = LearningHistory(
        user_id=current_user.id,
        activity_type="quiz_attempt",
        title=f"Quiz Completed: {quiz.title}",
        reference_id=attempt.id,
        details={"percentage": percentage, "score": earned_points, "total": total_possible_points},
        created_at=utcnow()
    )
    db.add(history)
    db.commit()

    return QuizResultResponse(
        attempt_id=attempt.id,
        quiz_id=quiz.id,
        quiz_title=quiz.title,
        score=earned_points,
        total_points=total_possible_points,
        percentage=percentage,
        total_time_seconds=sub_in.total_time_seconds,
        difficulty_level=quiz.difficulty,
        scores=scores_list,
        mastery_updates=mastery_updates,
        struggle_detected=struggle_detected,
        new_interventions=new_interventions
    )

@router.get("/attempt/{attempt_id}", response_model=QuizResultResponse)
def get_attempt_result(
    attempt_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    attempt = db.query(Attempt).filter_by(id=attempt_id, user_id=current_user.id).first()
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")

    quiz = attempt.quiz
    scores_list = []
    for s in attempt.scores:
        q = s.question
        scores_list.append(ScoreResult(
            question_id=q.id,
            question_text=q.text,
            selected_answer=s.selected_answer,
            correct_answer=q.correct_answer,
            is_correct=s.is_correct,
            explanation=q.explanation,
            response_time_seconds=s.response_time_seconds,
            points_awarded=s.points_awarded
        ))

    # Get current masteries for topics touched in this attempt
    topic_ids = list({s.question.topic_id for s in attempt.scores})
    masteries = db.query(TopicMastery).filter(
        TopicMastery.user_id == current_user.id,
        TopicMastery.topic_id.in_(topic_ids)
    ).all()

    mastery_updates = [
        {
            "topic_id": m.topic_id,
            "topic_title": m.topic.title if m.topic else "Topic",
            "mastery_score": m.mastery_score,
            "status": m.status
        }
        for m in masteries
    ]

    return QuizResultResponse(
        attempt_id=attempt.id,
        quiz_id=quiz.id,
        quiz_title=quiz.title,
        score=attempt.score,
        total_points=attempt.total_points,
        percentage=attempt.percentage,
        total_time_seconds=attempt.total_time_seconds,
        difficulty_level=attempt.difficulty_level,
        scores=scores_list,
        mastery_updates=mastery_updates,
        struggle_detected=False,
        new_interventions=[]
    )

