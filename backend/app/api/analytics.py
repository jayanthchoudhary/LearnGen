from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from backend.app.core.database import get_db
from backend.app.core.security import get_current_user
from backend.app.models.models import (
    User, LearnerProfile, TopicMastery, Topic, Course, Attempt,
    CourseEnrollment, Intervention, LearningHistory, CourseDocument, StudyMaterialProgress
)
from backend.app.schemas.schemas import DashboardAnalytics, TopicMasteryResponse

router = APIRouter(prefix="/analytics", tags=["Performance Analytics & Adaptive Paths"])

@router.get("/dashboard", response_model=DashboardAnalytics)
def get_dashboard_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    profile = db.query(LearnerProfile).filter_by(user_id=current_user.id).first()
    enrolled_count = db.query(CourseEnrollment).filter_by(user_id=current_user.id, status="active").count()
    
    # Topic masteries
    all_masteries = db.query(TopicMastery).filter_by(user_id=current_user.id).all()
    mastered_count = sum(1 for m in all_masteries if m.status == "mastered" or m.mastery_score >= 85.0)

    # Active interventions
    active_interventions = db.query(Intervention).filter_by(
        user_id=current_user.id,
        is_resolved=False
    ).all()

    # Recent attempts
    recent_attempts_db = db.query(Attempt).filter_by(
        user_id=current_user.id,
        status="completed"
    ).order_by(Attempt.completed_at.desc()).limit(6).all()

    recent_attempts = [
        {
            "id": a.id,
            "quiz_id": a.quiz_id,
            "quiz_title": a.quiz.title if a.quiz else "Quiz",
            "score": a.score,
            "total_points": a.total_points,
            "percentage": a.percentage,
            "difficulty": a.difficulty_level,
            "completed_at": a.completed_at.isoformat() if a.completed_at else None
        }
        for a in recent_attempts_db
    ]

    # Weak topics (< 65% mastery or novice/developing)
    weak_topics_list = []
    for m in all_masteries:
        if m.mastery_score < 65.0:
            topic = m.topic
            course = topic.course if topic else None
            # Check if has active intervention
            has_intervention = any(iv.topic_id == m.topic_id for iv in active_interventions)
            weak_topics_list.append({
                "topic_id": m.topic_id,
                "topic_title": topic.title if topic else "Topic",
                "course_id": course.id if course else None,
                "course_title": course.title if course else "Course",
                "mastery_score": m.mastery_score,
                "confidence_level": m.confidence_level,
                "status": m.status,
                "has_intervention": has_intervention,
                "average_response_time": m.average_response_time
            })

    # Sort weak topics ascending by mastery score (most critical first)
    weak_topics_list.sort(key=lambda x: x["mastery_score"])

    # Mastery by topic for radar/bar charts
    mastery_by_topic = [
        {
            "topic_id": m.topic_id,
            "topic_title": m.topic.title if m.topic else f"Topic {m.topic_id}",
            "course_title": m.topic.course.code if m.topic and m.topic.course else "CS",
            "mastery_score": m.mastery_score,
            "confidence_level": m.confidence_level,
            "status": m.status
        }
        for m in all_masteries
    ]

    # Performance trajectory (chronological attempts)
    trajectory_attempts = db.query(Attempt).filter_by(
        user_id=current_user.id,
        status="completed"
    ).order_by(Attempt.completed_at.asc()).all()

    performance_trajectory = [
        {
            "attempt_id": a.id,
            "date": a.completed_at.strftime("%b %d") if a.completed_at else "Recent",
            "percentage": a.percentage,
            "difficulty": a.difficulty_level,
            "quiz_title": a.quiz.title if a.quiz else "Quiz"
        }
        for a in trajectory_attempts[-10:]
    ]

    # Recommended next activities (Adaptive Learning Path)
    recommended_activities = []
    if active_interventions:
        first_iv = active_interventions[0]
        topic_title = first_iv.topic.title if first_iv.topic else "Remedial Topic"
        recommended_activities.append({
            "type": "intervention",
            "title": f"Review Struggling Concept: {topic_title}",
            "description": f"Targeted flashcards and concept breakdown triggered due to: {first_iv.trigger_reason}",
            "action_url": f"/interventions/{first_iv.id}",
            "priority": "High",
            "badge": "Urgent Review"
        })

    if weak_topics_list:
        weakest = weak_topics_list[0]
        recommended_activities.append({
            "type": "adaptive_quiz",
            "title": f"Strengthen Mastery in {weakest['topic_title']}",
            "description": f"Current mastery is {weakest['mastery_score']}%. Take an adaptive micro-practice session.",
            "course_id": weakest["course_id"],
            "topic_id": weakest["topic_id"],
            "priority": "Medium",
            "badge": "Skill Booster"
        })

    recommended_activities.append({
        "type": "ai_tutor",
        "title": "Ask LearnGen AI Tutor",
        "description": "Have an interactive Socratic dialogue grounded in your course materials.",
        "action_url": "/tutor",
        "priority": "Normal",
        "badge": "AI Guided"
    })

    return DashboardAnalytics(
        overall_mastery=profile.overall_mastery if profile else 0.0,
        total_quizzes_taken=profile.total_quizzes_taken if profile else 0,
        total_time_spent_seconds=profile.total_time_spent_seconds if profile else 0,
        streaks_count=profile.streaks_count if profile else 1,
        enrolled_courses_count=enrolled_count,
        topics_mastered_count=mastered_count,
        active_interventions_count=len(active_interventions),
        recent_attempts=recent_attempts,
        weak_topics=weak_topics_list[:4],
        mastery_by_topic=mastery_by_topic,
        performance_trajectory=performance_trajectory,
        recommended_activities=recommended_activities
    )

@router.get("/mastery-matrix")
def get_mastery_matrix(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    enrollments = db.query(CourseEnrollment).filter_by(user_id=current_user.id).all()
    matrix = []

    for enr in enrollments:
        course = enr.course
        topics_data = []
        for topic in course.topics:
            m = db.query(TopicMastery).filter_by(user_id=current_user.id, topic_id=topic.id).first()
            topics_data.append({
                "topic_id": topic.id,
                "title": topic.title,
                "order_index": topic.order_index,
                "mastery_score": m.mastery_score if m else 0.0,
                "confidence_level": m.confidence_level if m else 0.0,
                "total_questions_attempted": m.total_questions_attempted if m else 0,
                "correct_count": m.correct_count if m else 0,
                "status": m.status if m else "novice"
            })

        course_avg = sum(t["mastery_score"] for t in topics_data) / max(1, len(topics_data))
        matrix.append({
            "course_id": course.id,
            "course_title": course.title,
            "course_code": course.code,
            "average_mastery": round(course_avg, 1),
            "topics": topics_data
        })

    return matrix

@router.get("/weak-topics")
def get_weak_topics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    masteries = db.query(TopicMastery).filter(
        TopicMastery.user_id == current_user.id,
        TopicMastery.mastery_score < 65.0
    ).order_by(TopicMastery.mastery_score.asc()).all()

    results = []
    for m in masteries:
        topic = m.topic
        results.append({
            "topic_id": m.topic_id,
            "topic_title": topic.title if topic else "Topic",
            "course_id": topic.course_id if topic else None,
            "course_title": topic.course.title if topic and topic.course else "Course",
            "mastery_score": m.mastery_score,
            "status": m.status,
            "questions_attempted": m.total_questions_attempted,
            "accuracy": round((m.correct_count / max(1, m.total_questions_attempted)) * 100, 1),
            "average_response_time": m.average_response_time
        })
    return results


@router.get("/instructor-dashboard")
def get_instructor_dashboard_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Instructor Analytics Dashboard
    ==============================
    Provides full visibility into:
      • Number of unique students enrolled across courses
      • Detailed per-student progress (course mastery, quiz attempts, study materials completed)
      • Performance classification (Proficient, Developing, Struggling)
      • Per-course breakdown & enrollment counts
      • Struggling topics across the cohort requiring intervention
    """
    if current_user.role not in ["instructor", "admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Instructor permissions required to view the instructor analytics dashboard."
        )

    # 1. Fetch courses (instructor-owned or all published courses)
    courses_query = db.query(Course)
    if current_user.role == "instructor":
        # Include courses created by this instructor or published courses
        courses = courses_query.filter(
            (Course.creator_id == current_user.id) | (Course.is_published == True)
        ).all()
    else:
        courses = courses_query.all()

    course_ids = [c.id for c in courses]

    # 2. Fetch all enrollments for these courses
    enrollments = db.query(CourseEnrollment).filter(
        CourseEnrollment.course_id.in_(course_ids)
    ).all() if course_ids else []

    unique_student_ids = list({e.user_id for e in enrollments})
    total_students_enrolled = len(unique_student_ids)

    # 3. Pre-fetch documents, masteries, attempts, profiles, and interventions
    all_docs = db.query(CourseDocument).filter(
        CourseDocument.course_id.in_(course_ids)
    ).all() if course_ids else []
    docs_by_course = {}
    for d in all_docs:
        docs_by_course.setdefault(d.course_id, []).append(d)

    # Progress by user and doc
    prog_rows = db.query(StudyMaterialProgress).filter(
        StudyMaterialProgress.user_id.in_(unique_student_ids)
    ).all() if unique_student_ids else []
    user_doc_progress = {}
    for p in prog_rows:
        user_doc_progress.setdefault(p.user_id, {})[p.document_id] = p

    # Topic masteries for these students
    all_masteries = db.query(TopicMastery).filter(
        TopicMastery.user_id.in_(unique_student_ids)
    ).all() if unique_student_ids else []
    masteries_by_user = {}
    for m in all_masteries:
        masteries_by_user.setdefault(m.user_id, []).append(m)

    # Attempts
    all_attempts = db.query(Attempt).filter(
        Attempt.user_id.in_(unique_student_ids),
        Attempt.status == "completed"
    ).all() if unique_student_ids else []
    attempts_by_user = {}
    for a in all_attempts:
        attempts_by_user.setdefault(a.user_id, []).append(a)

    # Active interventions
    active_interventions = db.query(Intervention).filter(
        Intervention.user_id.in_(unique_student_ids),
        Intervention.is_resolved == False
    ).all() if unique_student_ids else []
    interventions_by_user = {iv.user_id for iv in active_interventions}

    # Student profiles
    profiles = db.query(LearnerProfile).filter(
        LearnerProfile.user_id.in_(unique_student_ids)
    ).all() if unique_student_ids else []
    profiles_by_user = {p.user_id: p for p in profiles}

    # 4. Build per-student enrollment progress list
    students_progress = []
    total_mastery_sum = 0.0
    mastery_eval_count = 0

    for enr in enrollments:
        student = enr.user
        course = enr.course
        if not student or not course:
            continue

        # Topics for this course
        course_topic_ids = [t.id for t in course.topics]
        student_masteries = [
            m for m in masteries_by_user.get(student.id, [])
            if m.topic_id in course_topic_ids
        ]

        # Calculate student's course mastery
        if student_masteries:
            course_mastery = round(sum(m.mastery_score for m in student_masteries) / len(student_masteries), 1)
        else:
            course_mastery = 0.0

        total_mastery_sum += course_mastery
        mastery_eval_count += 1

        # Quiz attempts for this course
        student_course_attempts = [
            a for a in attempts_by_user.get(student.id, [])
            if a.quiz and a.quiz.course_id == course.id
        ]
        quizzes_taken = len(student_course_attempts)
        avg_score = (
            round(sum(a.percentage for a in student_course_attempts) / quizzes_taken, 1)
            if quizzes_taken > 0 else 0.0
        )

        # Study materials progress
        course_docs = docs_by_course.get(course.id, [])
        total_materials = len(course_docs)
        completed_materials = 0
        if total_materials > 0:
            user_progs = user_doc_progress.get(student.id, {})
            completed_materials = sum(
                1 for d in course_docs if user_progs.get(d.id) and user_progs[d.id].is_completed
            )
        materials_pct = (
            round((completed_materials / total_materials) * 100, 1)
            if total_materials > 0 else 0.0
        )

        # Performance categorization
        if course_mastery >= 75.0 or (quizzes_taken > 0 and avg_score >= 80.0):
            perf_status = "Proficient"
        elif course_mastery >= 45.0 or (quizzes_taken > 0 and avg_score >= 50.0):
            perf_status = "Developing"
        else:
            perf_status = "Needs Attention"

        prof = profiles_by_user.get(student.id)
        has_intervention = student.id in interventions_by_user

        students_progress.append({
            "enrollment_id": enr.id,
            "student_id": student.id,
            "student_name": student.full_name,
            "student_email": student.email,
            "course_id": course.id,
            "course_title": course.title,
            "course_code": course.code,
            "enrolled_at": enr.enrolled_at.strftime("%b %d, %Y") if enr.enrolled_at else "Active",
            "status": enr.status,
            "course_mastery": course_mastery,
            "overall_mastery": prof.overall_mastery if prof else 0.0,
            "quizzes_taken": quizzes_taken,
            "average_quiz_score": avg_score,
            "materials_completed": completed_materials,
            "total_materials": total_materials,
            "materials_percentage": materials_pct,
            "performance_status": perf_status,
            "has_active_intervention": has_intervention,
            "learning_style": prof.learning_style if prof else "Adaptive",
            "last_active": enr.enrolled_at.strftime("%b %d") if enr.enrolled_at else "Recent"
        })

    # Sort students so those needing attention appear first
    priority_order = {"Needs Attention": 0, "Developing": 1, "Proficient": 2}
    students_progress.sort(key=lambda x: (priority_order.get(x["performance_status"], 3), -x["course_mastery"]))

    # 5. Course Overview Breakdown
    courses_overview = []
    for c in courses:
        enrolled_in_c = [e for e in enrollments if e.course_id == c.id]
        c_students_count = len(enrolled_in_c)

        # Average mastery for this course across enrolled students
        c_student_ids = [e.user_id for e in enrolled_in_c]
        c_topic_ids = [t.id for t in c.topics]
        c_masteries = [
            m for m in all_masteries
            if m.user_id in c_student_ids and m.topic_id in c_topic_ids
        ]
        avg_c_mastery = (
            round(sum(m.mastery_score for m in c_masteries) / len(c_masteries), 1)
            if c_masteries else 0.0
        )

        c_docs = docs_by_course.get(c.id, [])

        courses_overview.append({
            "course_id": c.id,
            "course_code": c.code,
            "course_title": c.title,
            "category": c.category,
            "difficulty_level": c.difficulty_level,
            "enrolled_students_count": c_students_count,
            "average_mastery": avg_c_mastery,
            "total_topics": len(c.topics),
            "total_materials": len(c_docs)
        })

    # 6. Struggling topics across cohort (mastery < 65%)
    struggling_topics = []
    for c in courses:
        for t in c.topics:
            t_masteries = [m for m in all_masteries if m.topic_id == t.id]
            if t_masteries:
                t_avg = round(sum(m.mastery_score for m in t_masteries) / len(t_masteries), 1)
                struggling_count = sum(1 for m in t_masteries if m.mastery_score < 60.0)
                if t_avg < 70.0 or struggling_count > 0:
                    struggling_topics.append({
                        "topic_id": t.id,
                        "topic_title": t.title,
                        "course_code": c.code,
                        "course_title": c.title,
                        "average_mastery": t_avg,
                        "struggling_students_count": struggling_count,
                        "total_evaluated": len(t_masteries)
                    })

    struggling_topics.sort(key=lambda x: x["average_mastery"])

    cohort_avg_mastery = (
        round(total_mastery_sum / max(1, mastery_eval_count), 1)
        if mastery_eval_count > 0 else 0.0
    )

    return {
        "summary": {
            "total_students_enrolled": total_students_enrolled,
            "total_enrollments": len(enrollments),
            "total_courses": len(courses),
            "cohort_average_mastery": cohort_avg_mastery,
            "total_quizzes_evaluated": len(all_attempts),
            "active_interventions_count": len(active_interventions)
        },
        "students_progress": students_progress,
        "courses_overview": courses_overview,
        "struggling_topics": struggling_topics[:6]
    }

