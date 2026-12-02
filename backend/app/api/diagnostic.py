from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from backend.app.core.database import get_db
from backend.app.core.security import get_current_user
from backend.app.models.models import (
    Course, Topic, Quiz, Question, Attempt, Score, TopicMastery, User, LearningHistory
)
from backend.app.schemas.schemas import QuizSubmitRequest, QuizResultResponse, ScoreResult
from backend.app.services.adaptive_engine import AdaptiveEngine, utcnow

router = APIRouter(prefix="/diagnostic", tags=["Diagnostic Assessment"])

@router.get("/course/{course_id}")
def get_course_diagnostic(
    course_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter_by(id=course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    # Look for existing diagnostic quiz
    diagnostic_quiz = db.query(Quiz).filter_by(
        course_id=course_id,
        quiz_type="diagnostic"
    ).first()

    if not diagnostic_quiz:
        # Create a diagnostic quiz automatically spanning available topics
        diagnostic_quiz = Quiz(
            course_id=course_id,
            title=f"{course.code} Diagnostic Placement Exam",
            description=f"Initial diagnostic assessment across core topics in {course.title}.",
            quiz_type="diagnostic",
            difficulty="Adaptive",
            total_questions=len(course.topics),
            time_limit_minutes=15,
            is_generated_by_ai=False
        )
        db.add(diagnostic_quiz)
        db.commit()
        db.refresh(diagnostic_quiz)

        # Pull 1 representative question from each topic if available
        for topic in course.topics:
            existing_q = db.query(Question).filter_by(topic_id=topic.id).first()
            if existing_q and not existing_q.quiz_id:
                existing_q.quiz_id = diagnostic_quiz.id

        db.commit()

    questions = db.query(Question).filter_by(quiz_id=diagnostic_quiz.id).all()
    if not questions:
        # If no questions linked directly to quiz, pull from topics
        for topic in course.topics:
            topic_questions = db.query(Question).filter_by(topic_id=topic.id).all()
            questions.extend(topic_questions[:1])

    return {
        "quiz_id": diagnostic_quiz.id,
        "course_id": course.id,
        "course_title": course.title,
        "title": diagnostic_quiz.title,
        "description": diagnostic_quiz.description,
        "total_questions": len(questions),
        "time_limit_minutes": diagnostic_quiz.time_limit_minutes,
        "questions": [
            {
                "id": q.id,
                "topic_id": q.topic_id,
                "topic_title": q.topic.title if q.topic else "General",
                "text": q.text,
                "question_type": q.question_type,
                "options": q.options,
                "difficulty": q.difficulty,
                "points": q.points
            }
            for q in questions
        ]
    }

@router.post("/submit", response_model=QuizResultResponse)
def submit_diagnostic(
    sub_in: QuizSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    quiz = db.query(Quiz).filter_by(id=sub_in.quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    # Fetch all submitted questions
    q_ids = [a.question_id for a in sub_in.answers]
    questions_map = {q.id: q for q in db.query(Question).filter(Question.id.in_(q_ids)).all()}

    earned_points = 0
    total_possible_points = 0
    scores_list: List[ScoreResult] = []
    responses_by_topic: Dict[int, List[Dict[str, Any]]] = {}

    # Create Attempt record
    attempt = Attempt(
        user_id=current_user.id,
        quiz_id=quiz.id,
        status="completed",
        started_at=utcnow(),
        completed_at=utcnow(),
        total_time_seconds=sub_in.total_time_seconds,
        difficulty_level="Adaptive"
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

        # Record Score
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

        # Check for struggle and create intervention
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

    # Update Learner Profile
    AdaptiveEngine.update_learner_profile_aggregates(db, current_user.id, sub_in.total_time_seconds)

    # Log learning history
    history = LearningHistory(
        user_id=current_user.id,
        activity_type="diagnostic",
        title=f"Diagnostic Exam Completed: {quiz.title}",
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
        difficulty_level="Adaptive",
        scores=scores_list,
        mastery_updates=mastery_updates,
        struggle_detected=struggle_detected,
        new_interventions=new_interventions
    )

