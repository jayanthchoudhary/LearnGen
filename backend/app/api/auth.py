from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import timedelta
from backend.app.core.database import get_db
from backend.app.core.security import hash_password, verify_password, create_access_token, get_current_user
from backend.app.core.config import settings
from backend.app.models.models import User, LearnerProfile
from backend.app.schemas.schemas import UserRegister, UserLogin, TokenResponse, UserResponse, LearnerProfileResponse, LearnerProfileUpdate

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=TokenResponse)
def register(user_in: UserRegister, db: Session = Depends(get_db)):
    email_clean = str(user_in.email).lower().strip()
    role_clean = (user_in.role or "student").lower().strip()

    # Instructor Secret Code Verification
    if role_clean in ["instructor", "admin"]:
        provided_code = (user_in.secret_code or "").strip()
        expected_code = (settings.INSTRUCTOR_SECRET_CODE or "INSTRUCTOR2026").strip()
        if not provided_code or provided_code != expected_code:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid Instructor Secret Code. Creating an Instructor account requires the secret authorization code provided to certified instructors."
            )

    existing = db.query(User).filter(func.lower(User.email) == email_clean).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists."
        )

    user = User(
        email=email_clean,
        hashed_password=hash_password(user_in.password),
        full_name=user_in.full_name.strip(),
        role=role_clean,
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Initialize learner profile
    profile = LearnerProfile(
        user_id=user.id,
        preferred_difficulty="Medium",
        overall_mastery=0.0,
        target_goal="Master Core Foundations",
        learning_style="Adaptive Visual"
    )
    db.add(profile)
    db.commit()

    token = create_access_token(data={"sub": user.email, "role": user.role, "user_id": user.id})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role
        }
    }

@router.post("/login", response_model=TokenResponse)
def login(login_data: UserLogin, db: Session = Depends(get_db)):
    email_clean = str(login_data.email).lower().strip()
    user = db.query(User).filter(func.lower(User.email) == email_clean).first()
    if not user:
        if email_clean in ["student", "alex", "alex chen", "alex@learngen.ai"]:
            user = db.query(User).filter(func.lower(User.email) == "student@learngen.ai").first()
        elif email_clean in ["instructor", "sarah", "dr. sarah miller"]:
            user = db.query(User).filter(func.lower(User.email) == "instructor@learngen.ai").first()

    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password."
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Account is inactive.")

    token = create_access_token(data={"sub": user.email, "role": user.role, "user_id": user.id})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role
        }
    }

@router.post("/token", response_model=TokenResponse)
def login_oauth2(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    email_clean = str(form_data.username).lower().strip()
    user = db.query(User).filter(func.lower(User.email) == email_clean).first()
    if not user:
        if email_clean in ["student", "alex", "alex chen", "alex@learngen.ai"]:
            user = db.query(User).filter(func.lower(User.email) == "student@learngen.ai").first()
        elif email_clean in ["instructor", "sarah", "dr. sarah miller"]:
            user = db.query(User).filter(func.lower(User.email) == "instructor@learngen.ai").first()

    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password."
        )
    token = create_access_token(data={"sub": user.email, "role": user.role, "user_id": user.id})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role
        }
    }

@router.get("/me")
def get_current_user_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    profile = db.query(LearnerProfile).filter_by(user_id=current_user.id).first()
    return {
        "user": {
            "id": current_user.id,
            "email": current_user.email,
            "full_name": current_user.full_name,
            "role": current_user.role,
            "created_at": current_user.created_at
        },
        "profile": {
            "preferred_difficulty": profile.preferred_difficulty if profile else "Medium",
            "overall_mastery": profile.overall_mastery if profile else 0.0,
            "target_goal": profile.target_goal if profile else "Master Core Foundations",
            "learning_style": profile.learning_style if profile else "Adaptive Visual",
            "streaks_count": profile.streaks_count if profile else 1,
            "total_quizzes_taken": profile.total_quizzes_taken if profile else 0,
            "total_time_spent_seconds": profile.total_time_spent_seconds if profile else 0
        }
    }

@router.put("/profile")
def update_profile(
    profile_in: LearnerProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    profile = db.query(LearnerProfile).filter_by(user_id=current_user.id).first()
    if not profile:
        profile = LearnerProfile(user_id=current_user.id)
        db.add(profile)

    if profile_in.preferred_difficulty is not None:
        profile.preferred_difficulty = profile_in.preferred_difficulty
    if profile_in.target_goal is not None:
        profile.target_goal = profile_in.target_goal
    if profile_in.learning_style is not None:
        profile.learning_style = profile_in.learning_style

    db.commit()
    db.refresh(profile)
    return profile

