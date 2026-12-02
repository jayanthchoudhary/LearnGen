from backend.app.services.adaptive_engine import AdaptiveEngine
from backend.app.models.models import Topic, Course, Quiz, Attempt

def test_question_performance_calculation():
    # Fast correct Easy
    score_fast_easy = AdaptiveEngine.calculate_question_performance(True, "Easy", 10.0)
    assert score_fast_easy >= 80.0

    # Fast correct Hard
    score_fast_hard = AdaptiveEngine.calculate_question_performance(True, "Hard", 12.0)
    assert score_fast_hard >= 95.0

    # Slow hesitation incorrect
    score_wrong_easy = AdaptiveEngine.calculate_question_performance(False, "Easy", 55.0)
    assert score_wrong_easy <= 20.0

def test_status_labels():
    assert AdaptiveEngine.get_status_label(90.0) == "mastered"
    assert AdaptiveEngine.get_status_label(75.0) == "proficient"
    assert AdaptiveEngine.get_status_label(55.0) == "developing"
    assert AdaptiveEngine.get_status_label(30.0) == "novice"

def test_adaptive_difficulty_selection(db, test_user):
    course = Course(title="Test Course", code="TC101", creator_id=test_user.id)
    db.add(course)
    db.commit()

    topic = Topic(course_id=course.id, title="Test Topic", order_index=0)
    db.add(topic)
    db.commit()

    # Initial selection without prior mastery
    diff = AdaptiveEngine.select_adaptive_difficulty(db, test_user.id, topic.id)
    assert diff == "Medium"

    # Simulate novice mastery (25%) -> should recommend Easy
    AdaptiveEngine.update_topic_mastery(db, test_user.id, topic.id, [
        {"is_correct": False, "difficulty": "Medium", "response_time_seconds": 45.0},
        {"is_correct": False, "difficulty": "Easy", "response_time_seconds": 50.0}
    ])
    diff_after_fail = AdaptiveEngine.select_adaptive_difficulty(db, test_user.id, topic.id)
    assert diff_after_fail == "Easy"

def test_struggle_detection_and_intervention(db, test_user):
    course = Course(title="Test Course 2", code="TC102", creator_id=test_user.id)
    db.add(course)
    db.commit()

    topic = Topic(
        course_id=course.id,
        title="Complex Topic",
        order_index=0,
        key_concepts=["State Logic", "Recurrence"]
    )
    db.add(topic)
    db.commit()

    # Fail multiple questions to trigger struggle state
    failures = [
        {"is_correct": False, "difficulty": "Medium", "response_time_seconds": 48.0},
        {"is_correct": False, "difficulty": "Medium", "response_time_seconds": 52.0},
        {"is_correct": False, "difficulty": "Easy", "response_time_seconds": 60.0}
    ]

    mastery = AdaptiveEngine.update_topic_mastery(db, test_user.id, topic.id, failures)
    intervention = AdaptiveEngine.evaluate_struggle_and_create_interventions(
        db, test_user.id, topic.id, mastery, failures
    )

    assert intervention is not None
    assert intervention.is_resolved is False
    assert "flashcards" in intervention.content
    assert len(intervention.content["flashcards"]) >= 2

