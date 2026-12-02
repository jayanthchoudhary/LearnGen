import pytest
from fastapi import HTTPException
from backend.app.api.auth import register, login, get_current_user_profile, update_profile
from backend.app.schemas.schemas import UserRegister, UserLogin, LearnerProfileUpdate
from backend.app.models.models import User

def test_register_and_login_flow(db):
    email = "flow_test@learngen.ai"
    reg_data = UserRegister(email=email, password="TestPassword123!", full_name="Flow User", role="student")
    reg_res = register(reg_data, db=db)
    assert "access_token" in reg_res
    assert reg_res["user"]["email"] == email

    # Test login
    login_data = UserLogin(email=email, password="TestPassword123!")
    login_res = login(login_data, db=db)
    assert "access_token" in login_res
    assert login_res["user"]["email"] == email

def test_login_invalid_password(db, test_user):
    login_data = UserLogin(email=test_user.email, password="WrongPassword!")
    with pytest.raises(HTTPException) as excinfo:
        login(login_data, db=db)
    assert excinfo.value.status_code == 401

def test_user_profile_operations(db, test_user):
    profile_data = get_current_user_profile(current_user=test_user, db=db)
    assert profile_data["user"]["email"] == test_user.email
    assert "profile" in profile_data

    # Update profile
    update_data = LearnerProfileUpdate(preferred_difficulty="Hard", target_goal="Ace Algorithms")
    updated = update_profile(update_data, current_user=test_user, db=db)
    assert updated.preferred_difficulty == "Hard"
    assert updated.target_goal == "Ace Algorithms"
