from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from backend.app.core.database import get_db
from backend.app.core.security import get_current_user
from backend.app.models.models import Course, Topic, TopicMastery, User, LearningHistory
from backend.app.schemas.schemas import TutorQuery, TutorResponse
from backend.app.services.rag_service import rag_service
from backend.app.services.llm_service import llm_service
from backend.app.services.adaptive_engine import utcnow

router = APIRouter(prefix="/tutor", tags=["AI Tutor (RAG & Grounded Explanations)"])

@router.post("/chat", response_model=TutorResponse)
def chat_with_ai_tutor(
    query_in: TutorQuery,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter_by(id=query_in.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    topic_title = "General Course Material"
    if query_in.topic_id:
        topic = db.query(Topic).filter_by(id=query_in.topic_id).first()
        if topic:
            topic_title = topic.title

    # Retrieve context from ChromaDB vectorstore
    context_chunks = rag_service.query_context(
        course_id=course.id,
        query=query_in.query,
        top_k=4,
        topic_id=query_in.topic_id
    )

    # Generate answer with LLM service
    result = llm_service.generate_tutor_response(
        course_title=course.title,
        topic_title=topic_title,
        query=query_in.query,
        context_chunks=context_chunks,
        chat_history=query_in.chat_history
    )

    # Log to learning history
    history = LearningHistory(
        user_id=current_user.id,
        activity_type="tutor_chat",
        title=f"Asked AI Tutor about {topic_title}",
        reference_id=course.id,
        details={"query": query_in.query, "sources_count": len(context_chunks)},
        created_at=utcnow()
    )
    db.add(history)
    db.commit()

    return TutorResponse(
        answer=result["answer"],
        sources=result["sources"],
        suggested_followups=result["suggested_followups"],
        pedagogical_mode=result["pedagogical_mode"]
    )

@router.get("/suggestions")
def get_tutor_suggestions(
    course_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Find learner's lowest mastery topic in this course or overall
    query = db.query(TopicMastery).filter(TopicMastery.user_id == current_user.id)
    if course_id:
        topic_ids = [t.id for t in db.query(Topic).filter(Topic.course_id == course_id).all()]
        query = query.filter(TopicMastery.topic_id.in_(topic_ids))

    weakest = query.order_by(TopicMastery.mastery_score.asc()).first()
    topic_name = weakest.topic.title if weakest and weakest.topic else "Dynamic Programming"

    return {
        "weak_topic": topic_name,
        "suggested_prompts": [
            f"Explain {topic_name} using an intuitive real-world analogy.",
            f"What is the most common mistake students make in {topic_name}?",
            f"Can you walk me step-by-step through solving a problem in {topic_name}?",
            "What is the mathematical justification behind this algorithm?",
            "Give me a quick 2-minute concept recap to test my intuition."
        ]
    }

