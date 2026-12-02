"""
Study Materials API
===================
Coursera / Oracle-Academy style endpoints that:
  • Return PDF documents grouped by topic for an enrolled course
  • Serve the actual PDF bytes (enrolled students only)
  • Track per-user reading progress (page-level)
  • Mark a document as completed
  • Report whether the post-material quiz is unlocked
"""

import os
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Path, Query, status
from fastapi.responses import FileResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import get_current_user, decode_access_token, oauth2_scheme
from backend.app.models.models import (
    Course, Topic, CourseDocument, CourseEnrollment,
    StudyMaterialProgress, LearningHistory, User, utcnow
)

router = APIRouter(prefix="/study-materials", tags=["Study Materials"])


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def get_user_from_header_or_query(
    auth_token: Optional[str] = Depends(oauth2_scheme),
    token: Optional[str] = Query(None),
    db: Session = Depends(get_db),
) -> User:
    """Authenticate user from either Bearer header or ?token= query parameter (for direct PDF serving/embeds)."""
    raw_token = auth_token or token
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_access_token(raw_token)
    if not payload or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    email: str = payload.get("sub")
    user = db.query(User).filter(func.lower(User.email) == email.lower().strip()).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def _require_enrollment(user: User, course_id: int, db: Session):
    """Ensure user is enrolled in course; if not yet enrolled, auto-enroll for seamless access."""
    enrollment = db.query(CourseEnrollment).filter_by(
        user_id=user.id, course_id=course_id
    ).first()
    if not enrollment:
        enrollment = CourseEnrollment(
            user_id=user.id,
            course_id=course_id,
            status="active"
        )
        db.add(enrollment)
        db.commit()
        db.refresh(enrollment)
    return enrollment


def _build_doc_progress(doc: CourseDocument, prog: Optional[StudyMaterialProgress]) -> dict:
    """Serialise a document with its current progress for the calling user."""
    return {
        "id": doc.id,
        "file_name": doc.file_name,
        "file_size": doc.file_size,
        "chunks_count": doc.chunks_count,
        "topic_id": doc.topic_id,
        "status": doc.status,
        "created_at": doc.created_at,
        # progress fields
        "total_pages": prog.total_pages if prog else 1,
        "last_page_read": prog.last_page_read if prog else 1,
        "completion_percentage": prog.completion_percentage if prog else 0.0,
        "is_completed": prog.is_completed if prog else False,
        "started_at": prog.started_at if prog else None,
        "completed_at": prog.completed_at if prog else None,
        # quiz locked until material is completed
        "quiz_unlocked": prog.is_completed if prog else False,
    }


# ---------------------------------------------------------------------------
# GET  /study-materials/{course_id}
#   Returns all topics with their associated study materials + progress
# ---------------------------------------------------------------------------

@router.get("/{course_id}")
def get_course_materials(
    course_id: int = Path(...),
    current_user: User = Depends(get_user_from_header_or_query),
    db: Session = Depends(get_db),
):
    """
    Return course topics with their study PDFs and reading progress.
    Only accessible by enrolled students (or instructors / admins).
    """
    course = db.query(Course).filter_by(id=course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")

    if current_user.role not in ("instructor", "admin"):
        _require_enrollment(current_user, course_id, db)

    # Fetch all progress records for this user in one query
    all_docs = db.query(CourseDocument).filter_by(course_id=course_id).all()
    doc_ids = [d.id for d in all_docs]

    progress_map: dict[int, StudyMaterialProgress] = {}
    if doc_ids:
        prog_rows = db.query(StudyMaterialProgress).filter(
            StudyMaterialProgress.user_id == current_user.id,
            StudyMaterialProgress.document_id.in_(doc_ids)
        ).all()
        progress_map = {p.document_id: p for p in prog_rows}

    doc_map: dict[Optional[int], list] = {}  # topic_id -> list[doc]
    for doc in all_docs:
        doc_map.setdefault(doc.topic_id, []).append(doc)

    topics_with_materials = []
    for topic in sorted(course.topics, key=lambda t: t.order_index):
        docs = doc_map.get(topic.id, [])
        material_docs = [_build_doc_progress(d, progress_map.get(d.id)) for d in docs]

        # Topic-level completion: all docs completed (or no docs → not applicable)
        topic_completed = len(docs) > 0 and all(d["is_completed"] for d in material_docs)
        avg_prog = (
            sum(d["completion_percentage"] for d in material_docs) / len(material_docs)
            if material_docs else 0.0
        )

        topics_with_materials.append({
            "id": topic.id,
            "title": topic.title,
            "description": topic.description,
            "order_index": topic.order_index,
            "estimated_minutes": topic.estimated_minutes,
            "key_concepts": topic.key_concepts or [],
            "materials": material_docs,
            "material_count": len(material_docs),
            "topic_completion_percentage": round(avg_prog, 1),
            "topic_completed": topic_completed,
            "quiz_unlocked": topic_completed,  # quiz gate
        })

    # General (not topic-specific) documents
    general_docs = doc_map.get(None, [])
    general_materials = [_build_doc_progress(d, progress_map.get(d.id)) for d in general_docs]

    total_docs = len(all_docs)
    completed_docs = sum(1 for p in progress_map.values() if p.is_completed)
    overall_pct = round((completed_docs / total_docs * 100) if total_docs else 0.0, 1)

    return {
        "course_id": course.id,
        "course_title": course.title,
        "course_code": course.code,
        "topics": topics_with_materials,
        "general_materials": general_materials,
        "total_materials": total_docs,
        "completed_materials": completed_docs,
        "overall_completion_percentage": overall_pct,
    }


# ---------------------------------------------------------------------------
# GET  /study-materials/{course_id}/serve/{document_id}
#   Stream the PDF file (enrollment-gated)
# ---------------------------------------------------------------------------

@router.get("/{course_id}/serve/{document_id}")
def serve_pdf(
    course_id: int = Path(...),
    document_id: int = Path(...),
    current_user: User = Depends(get_user_from_header_or_query),
    db: Session = Depends(get_db),
):
    """Serve the raw PDF bytes for in-browser viewing."""
    if current_user.role not in ("instructor", "admin"):
        _require_enrollment(current_user, course_id, db)

    doc = db.query(CourseDocument).filter_by(id=document_id, course_id=course_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    if not os.path.exists(doc.file_path):
        raise HTTPException(status_code=404, detail="PDF file missing on server.")

    # Auto-create a progress record if none exists
    prog = db.query(StudyMaterialProgress).filter_by(
        user_id=current_user.id, document_id=doc.id
    ).first()
    if not prog:
        prog = StudyMaterialProgress(
            user_id=current_user.id,
            document_id=doc.id,
            total_pages=1,
            last_page_read=1,
            completion_percentage=0.0,
            is_completed=False,
        )
        db.add(prog)
        # Log "pdf_study" in learning history
        db.add(LearningHistory(
            user_id=current_user.id,
            activity_type="pdf_study",
            title=f"Started reading: {doc.file_name}",
            reference_id=doc.id,
            details={"course_id": course_id, "document_id": doc.id},
        ))
        db.commit()

    return FileResponse(
        path=doc.file_path,
        media_type="application/pdf",
        filename=doc.file_name,
        headers={
            "Content-Disposition": f'inline; filename="{doc.file_name}"',
            "Content-Type": "application/pdf",
            "Cache-Control": "private, max-age=3600",
        },
    )


# ---------------------------------------------------------------------------
# POST /study-materials/{course_id}/progress/{document_id}
#   Update reading progress (page number, completion %)
# ---------------------------------------------------------------------------

@router.post("/{course_id}/progress/{document_id}")
def update_progress(
    course_id: int = Path(...),
    document_id: int = Path(...),
    last_page_read: int = Query(..., ge=1),
    total_pages: int = Query(..., ge=1),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Update the reading progress for a specific document.
    Automatically marks complete when last_page >= total_pages.
    """
    if current_user.role not in ("instructor", "admin"):
        _require_enrollment(current_user, course_id, db)

    doc = db.query(CourseDocument).filter_by(id=document_id, course_id=course_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    prog = db.query(StudyMaterialProgress).filter_by(
        user_id=current_user.id, document_id=doc.id
    ).first()

    if not prog:
        prog = StudyMaterialProgress(
            user_id=current_user.id,
            document_id=doc.id,
        )
        db.add(prog)

    prog.total_pages = total_pages
    prog.last_page_read = min(last_page_read, total_pages)
    prog.completion_percentage = round((prog.last_page_read / total_pages) * 100, 1)

    just_completed = False
    if prog.last_page_read >= total_pages and not prog.is_completed:
        prog.is_completed = True
        prog.completed_at = utcnow()
        just_completed = True
        # Log completion
        db.add(LearningHistory(
            user_id=current_user.id,
            activity_type="pdf_study",
            title=f"Completed reading: {doc.file_name}",
            reference_id=doc.id,
            details={"course_id": course_id, "document_id": doc.id, "completed": True},
        ))

    db.commit()
    db.refresh(prog)

    return {
        "document_id": doc.id,
        "last_page_read": prog.last_page_read,
        "total_pages": prog.total_pages,
        "completion_percentage": prog.completion_percentage,
        "is_completed": prog.is_completed,
        "quiz_unlocked": prog.is_completed,
        "just_completed": just_completed,
    }


# ---------------------------------------------------------------------------
# POST /study-materials/{course_id}/complete/{document_id}
#   Mark a document as manually completed (e.g. user clicked "Mark Complete")
# ---------------------------------------------------------------------------

@router.post("/{course_id}/complete/{document_id}")
def mark_complete(
    course_id: int = Path(...),
    document_id: int = Path(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role not in ("instructor", "admin"):
        _require_enrollment(current_user, course_id, db)

    doc = db.query(CourseDocument).filter_by(id=document_id, course_id=course_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    prog = db.query(StudyMaterialProgress).filter_by(
        user_id=current_user.id, document_id=doc.id
    ).first()

    if not prog:
        prog = StudyMaterialProgress(
            user_id=current_user.id,
            document_id=doc.id,
        )
        db.add(prog)

    if not prog.is_completed:
        prog.is_completed = True
        prog.completion_percentage = 100.0
        prog.last_page_read = prog.total_pages
        prog.completed_at = utcnow()
        db.add(LearningHistory(
            user_id=current_user.id,
            activity_type="pdf_study",
            title=f"Marked complete: {doc.file_name}",
            reference_id=doc.id,
            details={"course_id": course_id, "document_id": doc.id, "completed": True},
        ))
        db.commit()

    db.refresh(prog)
    return {
        "success": True,
        "document_id": doc.id,
        "is_completed": prog.is_completed,
        "quiz_unlocked": True,
        "message": f'"{doc.file_name}" marked as completed. Quiz is now unlocked!',
    }

