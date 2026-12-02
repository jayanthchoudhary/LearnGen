import math
import datetime
from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session
from backend.app.models.models import (
    User, LearnerProfile, TopicMastery, Topic, Question,
    Attempt, Score, Intervention, LearningHistory, Quiz
)

def utcnow():
    return datetime.datetime.now(datetime.timezone.utc)

class AdaptiveEngine:
    """
    Intelligent Adaptive Learning Engine:
    - Calculates topic mastery using weighted difficulty, response speed, and exponential Bayesian smoothing.
    - Detects struggle states based on accuracy thresholds, failure streaks, and hesitation times.
    - Generates personalized remedial interventions (flashcards, summaries, reassessments).
    - Dynamically calibrates question difficulty and learning paths.
    """

    DIFFICULTY_WEIGHTS = {
        "Easy": 0.8,
        "Medium": 1.0,
        "Hard": 1.3
    }

    STATUS_THRESHOLDS = [
        (85.0, "mastered"),
        (70.0, "proficient"),
        (45.0, "developing"),
        (0.0, "novice")
    ]

    @staticmethod
    def get_status_label(mastery_score: float) -> str:
        for threshold, label in AdaptiveEngine.STATUS_THRESHOLDS:
            if mastery_score >= threshold:
                return label
        return "novice"

    @classmethod
    def calculate_question_performance(cls, is_correct: bool, difficulty: str, response_time: float) -> float:
        """
        Calculates a performance score (0 - 100) for an individual question answer.
        Factors in difficulty tier and speed efficiency.
        """
        weight = cls.DIFFICULTY_WEIGHTS.get(difficulty, 1.0)
        
        if is_correct:
            # Baseline correct score
            base = 80.0 * weight
            # Speed bonus: faster response (5s - 25s) gets up to +20 points
            if response_time > 0:
                if response_time < 15:
                    speed_bonus = 20.0
                elif response_time < 30:
                    speed_bonus = 10.0
                elif response_time < 60:
                    speed_bonus = 0.0
                else:
                    speed_bonus = -5.0  # Hesitated / probable guess
            else:
                speed_bonus = 10.0
            return min(100.0, max(50.0, base + speed_bonus))
        else:
            # Incorrect answer penalty
            # Missing an Easy question is penalized more severely than missing a Hard question
            if difficulty == "Easy":
                return 15.0
            elif difficulty == "Medium":
                return 30.0
            else: # Hard
                return 40.0

    @classmethod
    def update_topic_mastery(
        cls,
        db: Session,
        user_id: int,
        topic_id: int,
        question_results: List[Dict[str, Any]]
    ) -> TopicMastery:
        """
        Updates topic mastery record in DB using exponential smoothing and performance scoring.
        """
        mastery = db.query(TopicMastery).filter_by(user_id=user_id, topic_id=topic_id).first()
        if not mastery:
            mastery = TopicMastery(
                user_id=user_id,
                topic_id=topic_id,
                mastery_score=50.0,  # Prior baseline
                confidence_level=0.4,
                total_questions_attempted=0,
                correct_count=0,
                average_response_time=25.0,
                status="developing",
                last_assessed_at=utcnow()
            )
            db.add(mastery)
            db.flush()

        # Aggregate current batch results for this topic
        total_q = len(question_results)
        if total_q == 0:
            return mastery

        correct_count = sum(1 for r in question_results if r["is_correct"])
        batch_times = [r.get("response_time_seconds", 25.0) for r in question_results]
        avg_batch_time = sum(batch_times) / total_q

        # Calculate batch performance average
        batch_performances = [
            cls.calculate_question_performance(
                r["is_correct"],
                r.get("difficulty", "Medium"),
                r.get("response_time_seconds", 25.0)
            )
            for r in question_results
        ]
        batch_score = sum(batch_performances) / total_q

        # Adaptive learning rate (alpha): decreases as total attempts grow (stabilization)
        prior_n = mastery.total_questions_attempted
        alpha = max(0.20, 0.50 / math.sqrt(max(1, prior_n // 3 + 1)))

        new_mastery_score = (mastery.mastery_score * (1.0 - alpha)) + (batch_score * alpha)
        new_mastery_score = max(0.0, min(100.0, round(new_mastery_score, 1)))

        # Update stats
        new_total_q = prior_n + total_q
        new_correct = mastery.correct_count + correct_count
        new_avg_time = ((mastery.average_response_time * prior_n) + (avg_batch_time * total_q)) / new_total_q

        # Update confidence level (increases with sample size, max 0.98)
        new_confidence = min(0.98, round(0.40 + 0.58 * (1.0 - math.exp(-new_total_q / 12.0)), 2))

        mastery.mastery_score = new_mastery_score
        mastery.confidence_level = new_confidence
        mastery.total_questions_attempted = new_total_q
        mastery.correct_count = new_correct
        mastery.average_response_time = round(new_avg_time, 1)
        mastery.status = cls.get_status_label(new_mastery_score)
        mastery.last_assessed_at = utcnow()

        db.flush()
        return mastery

    @classmethod
    def evaluate_struggle_and_create_interventions(
        cls,
        db: Session,
        user_id: int,
        topic_id: int,
        mastery: TopicMastery,
        recent_results: List[Dict[str, Any]]
    ) -> Optional[Intervention]:
        """
        Struggle Detection:
        Identifies whether learner needs remediation based on:
        1. Low mastery score (< 55%)
        2. High error rate (< 50% correct in recent batch)
        3. Excessive response time on failed questions (> 40s)
        """
        if not recent_results:
            return None

        batch_correct = sum(1 for r in recent_results if r["is_correct"])
        batch_accuracy = batch_correct / len(recent_results)
        slow_failures = any(not r["is_correct"] and r.get("response_time_seconds", 0) > 40.0 for r in recent_results)

        is_struggling = False
        reason = ""

        if mastery.mastery_score < 55.0 and batch_accuracy < 0.60:
            is_struggling = True
            reason = f"Mastery below threshold ({mastery.mastery_score}%) with {batch_accuracy*100:.0f}% accuracy."
        elif batch_accuracy <= 0.33 and len(recent_results) >= 3:
            is_struggling = True
            reason = f"Consecutive errors on {len(recent_results) - batch_correct} out of {len(recent_results)} questions."
        elif slow_failures and batch_accuracy < 0.50:
            is_struggling = True
            reason = "Extended deliberation time resulting in incorrect answers (concept hesitation)."

        if not is_struggling:
            return None

        # Check if an unresolved intervention already exists for this topic
        existing_active = db.query(Intervention).filter_by(
            user_id=user_id,
            topic_id=topic_id,
            is_resolved=False
        ).first()

        if existing_active:
            return existing_active

        # Retrieve topic details to generate tailored remedial content
        topic = db.query(Topic).filter_by(id=topic_id).first()
        topic_title = topic.title if topic else "Subject Domain"
        key_concepts = topic.key_concepts if topic and topic.key_concepts else ["Core Definitions", "Rules", "Applications"]

        # Look for or link a reassessment quiz
        reassess_quiz = db.query(Quiz).filter(
            Quiz.topic_id == topic_id,
            Quiz.quiz_type == "reassessment"
        ).first()

        # Build structured remedial intervention payload
        content = {
            "summary": f"Remedial Concept Guide for {topic_title}. Mastery currently at {mastery.mastery_score}%. Review these essential principles before reassessment.",
            "key_takeaways": [
                f"Master the core mechanism: {key_concepts[0] if len(key_concepts) > 0 else 'Core fundamentals'}.",
                f"Common pitfall to avoid: {key_concepts[1] if len(key_concepts) > 1 else 'Common edge cases'}.",
                "Check execution steps carefully before picking an answer."
            ],
            "flashcards": [
                {
                    "front": f"What is the foundational definition of {topic_title}?",
                    "back": f"{topic.description or 'A fundamental computer science concept requiring methodical decomposition.'}",
                    "tip": "Identify the primary invariant and constraints."
                },
                {
                    "front": f"How do you determine optimal efficiency in {topic_title}?",
                    "back": "Analyze asymptotic complexity (time and auxiliary space), eliminating redundant state recalculations.",
                    "tip": "Draw the recurrence tree or state diagram."
                },
                {
                    "front": "What is the recommended diagnostic check for tricky questions in this topic?",
                    "back": "Trace through a minimal non-trivial test case (size n=2 or 3) before committing to a choice.",
                    "tip": "Minimal examples uncover hidden assumptions."
                }
            ],
            "recommended_action": "Complete flashcard review and take the targeted reassessment quiz to recover mastery."
        }

        intervention = Intervention(
            user_id=user_id,
            topic_id=topic_id,
            trigger_reason=reason,
            intervention_type="flashcards",
            content=content,
            is_resolved=False,
            reassessment_quiz_id=reassess_quiz.id if reassess_quiz else None,
            created_at=utcnow()
        )
        db.add(intervention)

        # Log learning history
        history = LearningHistory(
            user_id=user_id,
            activity_type="intervention_triggered",
            title=f"Personalized Intervention: {topic_title}",
            reference_id=intervention.id,
            details={"reason": reason, "mastery_score": mastery.mastery_score},
            created_at=utcnow()
        )
        db.add(history)
        db.flush()

        return intervention

    @classmethod
    def resolve_intervention_if_eligible(
        cls,
        db: Session,
        user_id: int,
        quiz: Quiz,
        attempt: Attempt,
        percentage: float
    ) -> Optional[Intervention]:
        """
        If this was a reassessment quiz and the learner scored >= 65%, resolve any active intervention.
        """
        if quiz.quiz_type != "reassessment" or not quiz.topic_id:
            return None

        if percentage >= 65.0:
            intervention = db.query(Intervention).filter_by(
                user_id=user_id,
                topic_id=quiz.topic_id,
                is_resolved=False
            ).first()

            if intervention:
                intervention.is_resolved = True
                intervention.resolved_at = utcnow()

                # Record learning history
                topic = db.query(Topic).filter_by(id=quiz.topic_id).first()
                title_topic = topic.title if topic else "Remedial Topic"
                hist = LearningHistory(
                    user_id=user_id,
                    activity_type="intervention_completed",
                    title=f"Remedial Mastery Restored: {title_topic}",
                    reference_id=intervention.id,
                    details={"score": percentage, "quiz_id": quiz.id},
                    created_at=utcnow()
                )
                db.add(hist)
                db.flush()
                return intervention

        return None

    @classmethod
    def update_learner_profile_aggregates(
        cls,
        db: Session,
        user_id: int,
        time_spent_seconds: int
    ) -> LearnerProfile:
        """
        Recomputes overall mastery and profile stats across all topic masteries.
        """
        profile = db.query(LearnerProfile).filter_by(user_id=user_id).first()
        if not profile:
            profile = LearnerProfile(user_id=user_id)
            db.add(profile)
            db.flush()

        masteries = db.query(TopicMastery).filter_by(user_id=user_id).all()
        if masteries:
            avg_mastery = sum(m.mastery_score for m in masteries) / len(masteries)
            profile.overall_mastery = round(avg_mastery, 1)

        total_quizzes = db.query(Attempt).filter_by(user_id=user_id, status="completed").count()
        profile.total_quizzes_taken = total_quizzes
        profile.total_time_spent_seconds += max(0, time_spent_seconds)
        profile.updated_at = utcnow()

        db.flush()
        return profile

    @classmethod
    def select_adaptive_difficulty(cls, db: Session, user_id: int, topic_id: Optional[int]) -> str:
        """
        Chooses the optimal difficulty tier (Easy, Medium, Hard) for the next quiz or question.
        """
        if not topic_id:
            profile = db.query(LearnerProfile).filter_by(user_id=user_id).first()
            return profile.preferred_difficulty if profile else "Medium"

        mastery = db.query(TopicMastery).filter_by(user_id=user_id, topic_id=topic_id).first()
        if not mastery:
            return "Medium"

        if mastery.mastery_score < 45.0:
            return "Easy"
        elif mastery.mastery_score < 75.0:
            return "Medium"
        else:
            return "Hard"

