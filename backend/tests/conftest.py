import pytest
import os
import sys
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend.app.core.database import Base, get_db
from backend.app.core.security import hash_password, create_access_token
from backend.app.main import app
from backend.app.models.models import User, LearnerProfile

# In-memory SQLite with StaticPool so all threads share the exact same in-memory DB without locks
TEST_DATABASE_URL = "sqlite:///:memory:"

test_engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

@pytest.fixture(autouse=True)
def setup_db():
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)

@pytest.fixture
def db():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()

@pytest.fixture
def client(db):
    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

@pytest.fixture
def test_user(db):
    user = User(
        email="teststudent@learngen.ai",
        hashed_password=hash_password("Password123!"),
        full_name="Test Student",
        role="student",
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    profile = LearnerProfile(
        user_id=user.id,
        preferred_difficulty="Medium",
        overall_mastery=60.0,
        target_goal="Test Goals",
        learning_style="Visual"
    )
    db.add(profile)
    db.commit()
    return user

@pytest.fixture
def auth_headers(test_user):
    token = create_access_token(data={"sub": test_user.email, "role": test_user.role, "user_id": test_user.id})
    return {"Authorization": f"Bearer {token}"}
