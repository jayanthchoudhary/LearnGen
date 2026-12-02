import os
import shutil
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.core.security import get_current_user, get_current_active_instructor
from backend.app.core.config import settings
from backend.app.models.models import (
    Course, Topic, CourseEnrollment, CourseDocument, User, TopicMastery
)
from backend.app.schemas.schemas import CourseCreate, CourseResponse, CourseDetailResponse, TopicResponse, TopicCreate
from backend.app.services.rag_service import rag_service
from backend.app.api.study_materials import router as study_materials_router

router = APIRouter(prefix="/courses", tags=["Courses"])

@router.get("", response_model=List[CourseResponse])
def get_courses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    courses = db.query(Course).filter(Course.is_published == True).all()
    is_instructor = current_user.role in ["instructor", "admin"]
    user_enrollments = {
        e.course_id: e for e in db.query(CourseEnrollment).filter_by(user_id=current_user.id).all()
    }

    results = []
    for c in courses:
        topics_count = len(c.topics)
        is_enrolled = True if is_instructor else (c.id in user_enrollments)

        # Calculate average mastery across topics in this course
        avg_mastery = 0.0
        if topics_count > 0:
            topic_ids = [t.id for t in c.topics]
            masteries = db.query(TopicMastery).filter(
                TopicMastery.user_id == current_user.id,
                TopicMastery.topic_id.in_(topic_ids)
            ).all()
            if masteries:
                avg_mastery = round(sum(m.mastery_score for m in masteries) / len(masteries), 1)

        results.append({
            "id": c.id,
            "title": c.title,
            "code": c.code,
            "description": c.description,
            "category": c.category,
            "difficulty_level": c.difficulty_level,
            "is_published": c.is_published,
            "topics_count": topics_count,
            "enrolled": is_enrolled,
            "average_mastery": avg_mastery,
            "created_at": c.created_at
        })
    return results

@router.get("/enrolled", response_model=List[CourseResponse])
def get_enrolled_courses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    enrollments = db.query(CourseEnrollment).filter_by(
        user_id=current_user.id,
        status="active"
    ).all()

    enrolled_courses = []
    for enr in enrollments:
        c = enr.course
        topic_ids = [t.id for t in c.topics]
        avg_mastery = 0.0
        if topic_ids:
            masteries = db.query(TopicMastery).filter(
                TopicMastery.user_id == current_user.id,
                TopicMastery.topic_id.in_(topic_ids)
            ).all()
            if masteries:
                avg_mastery = round(sum(m.mastery_score for m in masteries) / len(masteries), 1)

        enrolled_courses.append({
            "id": c.id,
            "title": c.title,
            "code": c.code,
            "description": c.description,
            "category": c.category,
            "difficulty_level": c.difficulty_level,
            "is_published": c.is_published,
            "topics_count": len(c.topics),
            "enrolled": True,
            "average_mastery": avg_mastery,
            "created_at": c.created_at
        })
    return enrolled_courses

@router.get("/{course_id}", response_model=CourseDetailResponse)
def get_course_detail(
    course_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter_by(id=course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    is_instructor = current_user.role in ["instructor", "admin"]
    is_enrolled = True if is_instructor else (db.query(CourseEnrollment).filter_by(
        user_id=current_user.id,
        course_id=course.id
    ).first() is not None)

    # Load topics with user mastery
    topics_list = []
    for t in course.topics:
        m = db.query(TopicMastery).filter_by(
            user_id=current_user.id,
            topic_id=t.id
        ).first()

        topics_list.append({
            "id": t.id,
            "course_id": t.course_id,
            "title": t.title,
            "description": t.description,
            "order_index": t.order_index,
            "estimated_minutes": t.estimated_minutes,
            "key_concepts": t.key_concepts or [],
            "mastery_score": m.mastery_score if m else 0.0,
            "status": m.status if m else "novice"
        })

    # Load course documents
    docs_list = [
        {
            "id": d.id,
            "file_name": d.file_name,
            "file_size": d.file_size,
            "chunks_count": d.chunks_count,
            "topic_id": d.topic_id,
            "created_at": d.created_at
        }
        for d in course.documents
    ]

    avg_mastery = 0.0
    if topics_list:
        avg_mastery = round(sum(t["mastery_score"] for t in topics_list) / len(topics_list), 1)

    return {
        "id": course.id,
        "title": course.title,
        "code": course.code,
        "description": course.description,
        "category": course.category,
        "difficulty_level": course.difficulty_level,
        "is_published": course.is_published,
        "topics_count": len(course.topics),
        "enrolled": is_enrolled,
        "average_mastery": avg_mastery,
        "created_at": course.created_at,
        "topics": topics_list,
        "documents": docs_list
    }

@router.post("", response_model=CourseResponse)
def create_course(
    course_in: CourseCreate,
    current_user: User = Depends(get_current_active_instructor),
    db: Session = Depends(get_db)
):
    existing = db.query(Course).filter_by(code=course_in.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="A course with this code already exists")

    course = Course(
        title=course_in.title,
        code=course_in.code,
        description=course_in.description,
        category=course_in.category,
        difficulty_level=course_in.difficulty_level,
        creator_id=current_user.id,
        is_published=True
    )
    db.add(course)
    db.commit()
    db.refresh(course)

    return {
        "id": course.id,
        "title": course.title,
        "code": course.code,
        "description": course.description,
        "category": course.category,
        "difficulty_level": course.difficulty_level,
        "is_published": course.is_published,
        "topics_count": 0,
        "enrolled": True,
        "average_mastery": 0.0,
        "created_at": course.created_at
    }

@router.post("/{course_id}/topics", response_model=TopicResponse)
def create_topic(
    course_id: int,
    topic_in: TopicCreate,
    current_user: User = Depends(get_current_active_instructor),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter_by(id=course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    order_index = len(course.topics)
    topic = Topic(
        course_id=course.id,
        title=topic_in.title.strip(),
        description=topic_in.description.strip() if topic_in.description else None,
        order_index=order_index,
        estimated_minutes=topic_in.estimated_minutes,
        key_concepts=topic_in.key_concepts or []
    )
    db.add(topic)
    db.commit()
    db.refresh(topic)

    return {
        "id": topic.id,
        "course_id": topic.course_id,
        "title": topic.title,
        "description": topic.description,
        "order_index": topic.order_index,
        "estimated_minutes": topic.estimated_minutes,
        "key_concepts": topic.key_concepts or [],
        "mastery_score": 0.0,
        "status": "novice"
    }

@router.post("/{course_id}/enroll")
def enroll_course(
    course_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter_by(id=course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    existing = db.query(CourseEnrollment).filter_by(
        user_id=current_user.id,
        course_id=course_id
    ).first()

    if existing:
        return {"message": "Already enrolled in this course", "enrollment_id": existing.id}

    enrollment = CourseEnrollment(
        user_id=current_user.id,
        course_id=course_id,
        status="active"
    )
    db.add(enrollment)
    db.commit()
    return {"message": f"Successfully enrolled in {course.title}", "course_id": course.id}

@router.post("/{course_id}/upload-pdf")
async def upload_course_pdf(
    course_id: int,
    file: UploadFile = File(...),
    topic_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_active_instructor),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter_by(id=course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF documents are supported.")

    # Save to disk
    course_dir = os.path.join(settings.UPLOAD_DIR, f"course_{course_id}")
    os.makedirs(course_dir, exist_ok=True)
    saved_path = os.path.join(course_dir, file.filename)

    with open(saved_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    file_size = os.path.getsize(saved_path)
    if file_size > settings.MAX_FILE_SIZE_MB * 1024 * 1024:
        os.remove(saved_path)
        raise HTTPException(status_code=400, detail=f"File exceeds maximum allowed size ({settings.MAX_FILE_SIZE_MB}MB)")

    try:
        # Index into ChromaDB via RAG service
        rag_result = rag_service.process_and_index_pdf(
            file_path=saved_path,
            course_id=course_id,
            topic_id=topic_id,
            file_name=file.filename
        )

        # Store in database
        doc = CourseDocument(
            course_id=course_id,
            topic_id=topic_id,
            file_name=file.filename,
            file_path=saved_path,
            file_size=file_size,
            chroma_collection_id=rag_result["collection_name"],
            chunks_count=rag_result["chunks_indexed"],
            status="processed"
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)

        return {
            "success": True,
            "document_id": doc.id,
            "file_name": doc.file_name,
            "chunks_indexed": doc.chunks_count,
            "message": f"Successfully processed {doc.file_name} into AI vector knowledge base."
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error indexing document: {str(e)}")

# Mount study materials router as a sub-router for courses
router.include_router(study_materials_router, prefix="")

