from backend.app.api.courses import get_courses, get_enrolled_courses, enroll_course, get_course_detail
from backend.app.api.quizzes import submit_quiz_attempt, generate_ai_quiz, get_quiz
from backend.app.api.diagnostic import get_course_diagnostic, submit_diagnostic
from backend.app.models.models import Course, Topic, Quiz, Question
from backend.app.schemas.schemas import QuizSubmitRequest, AnswerSubmission, QuizCreateAI

def test_course_browsing_and_enrollment(db, test_user):
    course = Course(
        title="Distributed Systems",
        code="DIST202",
        description="Scalable architectures",
        category="Systems",
        difficulty_level="Advanced",
        creator_id=test_user.id,
        is_published=True
    )
    db.add(course)
    db.commit()

    courses = get_courses(current_user=test_user, db=db)
    assert any(c["code"] == "DIST202" for c in courses)

    # Enroll
    enroll_res = enroll_course(course.id, current_user=test_user, db=db)
    assert "Successfully enrolled" in enroll_res["message"]

    # Enrolled courses
    enrolled = get_enrolled_courses(current_user=test_user, db=db)
    assert any(c["id"] == course.id for c in enrolled)

def test_diagnostic_and_quiz_scoring(db, test_user):
    course = Course(title="Data Structures", code="DS303", creator_id=test_user.id)
    db.add(course)
    db.commit()

    topic = Topic(course_id=course.id, title="Heaps", order_index=0)
    db.add(topic)
    db.commit()

    quiz = Quiz(
        course_id=course.id,
        topic_id=topic.id,
        title="Heap Mastery Quiz",
        quiz_type="practice",
        difficulty="Medium",
        total_questions=2,
        time_limit_minutes=10
    )
    db.add(quiz)
    db.commit()

    q1 = Question(
        quiz_id=quiz.id,
        topic_id=topic.id,
        text="What is a min-heap?",
        options=["Root is minimum", "Root is maximum", "Binary tree", "Linked list"],
        correct_answer="Root is minimum",
        difficulty="Easy",
        points=10
    )
    q2 = Question(
        quiz_id=quiz.id,
        topic_id=topic.id,
        text="What is heap insertion time complexity?",
        options=["O(log N)", "O(N)", "O(1)", "O(N^2)"],
        correct_answer="O(log N)",
        difficulty="Medium",
        points=10
    )
    db.add_all([q1, q2])
    db.commit()

    # Submit quiz answers
    sub_req = QuizSubmitRequest(
        quiz_id=quiz.id,
        answers=[
            AnswerSubmission(question_id=q1.id, selected_answer="Root is minimum", response_time_seconds=12.0),
            AnswerSubmission(question_id=q2.id, selected_answer="O(log N)", response_time_seconds=18.0)
        ],
        total_time_seconds=30
    )

    result = submit_quiz_attempt(sub_req, current_user=test_user, db=db)
    assert result.percentage == 100.0
    assert result.score == 20
    assert len(result.mastery_updates) >= 1
    assert result.mastery_updates[0]["mastery_score"] > 50.0

def test_ai_quiz_generation_service(db, test_user):
    course = Course(title="Machine Learning", code="ML404", creator_id=test_user.id)
    db.add(course)
    db.commit()

    topic = Topic(course_id=course.id, title="Loss Functions", order_index=0)
    db.add(topic)
    db.commit()

    gen_req = QuizCreateAI(
        course_id=course.id,
        topic_id=topic.id,
        difficulty="Medium",
        num_questions=3,
        use_rag_context=False
    )

    generated = generate_ai_quiz(gen_req, current_user=test_user, db=db)
    assert generated.is_generated_by_ai is True
    assert len(generated.questions) == 3
