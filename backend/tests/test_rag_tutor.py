from backend.app.api.tutor import chat_with_ai_tutor, get_tutor_suggestions
from backend.app.schemas.schemas import TutorQuery
from backend.app.models.models import Course, Topic

def test_tutor_chat_service(db, test_user):
    course = Course(title="Algorithms", code="ALG505", creator_id=test_user.id)
    db.add(course)
    db.commit()

    topic = Topic(course_id=course.id, title="Dynamic Programming", order_index=0)
    db.add(topic)
    db.commit()

    query = TutorQuery(
        course_id=course.id,
        topic_id=topic.id,
        query="Explain optimal substructure in dynamic programming",
        chat_history=[]
    )

    response = chat_with_ai_tutor(query, current_user=test_user, db=db)
    assert len(response.answer) > 30
    assert len(response.suggested_followups) >= 2

def test_tutor_suggestions(db, test_user):
    course = Course(title="Algorithms 2", code="ALG606", creator_id=test_user.id)
    db.add(course)
    db.commit()

    sugg = get_tutor_suggestions(course_id=course.id, current_user=test_user, db=db)
    assert "suggested_prompts" in sugg
    assert len(sugg["suggested_prompts"]) >= 3
