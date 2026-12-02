from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from backend.app.core.database import get_db
from backend.app.core.security import get_current_user
from backend.app.models.models import Intervention, Topic, Course, Quiz, User, LearningHistory
from backend.app.schemas.schemas import InterventionResponse, InterventionResolveRequest
from backend.app.services.adaptive_engine import utcnow

router = APIRouter(prefix="/interventions", tags=["Personalized Interventions"])

@router.get("", response_model=List[InterventionResponse])
def get_interventions(
    is_resolved: Optional[bool] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(Intervention).filter(Intervention.user_id == current_user.id)
    if is_resolved is not None:
        query = query.filter(Intervention.is_resolved == is_resolved)

    interventions = query.order_by(Intervention.created_at.desc()).all()
    
    results = []
    for iv in interventions:
        topic = iv.topic
        course = topic.course if topic else None
        results.append(InterventionResponse(
            id=iv.id,
            user_id=iv.user_id,
            topic_id=iv.topic_id,
            topic_title=topic.title if topic else "Topic",
            course_id=course.id if course else 0,
            trigger_reason=iv.trigger_reason,
            intervention_type=iv.intervention_type,
            content=iv.content or {},
            is_resolved=iv.is_resolved,
            reassessment_quiz_id=iv.reassessment_quiz_id,
            created_at=iv.created_at,
            resolved_at=iv.resolved_at
        ))
    return results

@router.get("/{intervention_id}", response_model=InterventionResponse)
def get_intervention_detail(
    intervention_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    iv = db.query(Intervention).filter_by(
        id=intervention_id,
        user_id=current_user.id
    ).first()

    if not iv:
        raise HTTPException(status_code=404, detail="Intervention not found")

    topic = iv.topic
    course = topic.course if topic else None

    return InterventionResponse(
        id=iv.id,
        user_id=iv.user_id,
        topic_id=iv.topic_id,
        topic_title=topic.title if topic else "Topic",
        course_id=course.id if course else 0,
        trigger_reason=iv.trigger_reason,
        intervention_type=iv.intervention_type,
        content=iv.content or {},
        is_resolved=iv.is_resolved,
        reassessment_quiz_id=iv.reassessment_quiz_id,
        created_at=iv.created_at,
        resolved_at=iv.resolved_at
    )

@router.post("/{intervention_id}/resolve")
def resolve_intervention(
    intervention_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    iv = db.query(Intervention).filter_by(
        id=intervention_id,
        user_id=current_user.id
    ).first()

    if not iv:
        raise HTTPException(status_code=404, detail="Intervention not found")

    iv.is_resolved = True
    iv.resolved_at = utcnow()

    # Log history
    hist = LearningHistory(
        user_id=current_user.id,
        activity_type="intervention_completed",
        title=f"Completed Intervention Review for {iv.topic.title if iv.topic else 'Topic'}",
        reference_id=iv.id,
        details={"status": "resolved_by_study"},
        created_at=utcnow()
    )
    db.add(hist)
    db.commit()

    return {"message": "Intervention marked as resolved.", "intervention_id": iv.id}

