import os
import sys
import datetime
from sqlalchemy.orm import Session

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

# Add project root to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.app.core.database import SessionLocal, engine, Base
from backend.app.core.security import hash_password
from backend.app.models.models import (
    User, LearnerProfile, Course, CourseEnrollment, Topic,
    Quiz, Question, Attempt, Score, TopicMastery,
    LearningHistory, Intervention
)

def utcnow():
    return datetime.datetime.now(datetime.timezone.utc)

def seed_database():
    db: Session = SessionLocal()
    try:
        print("[*] Checking existing data...")
        existing_user = db.query(User).filter_by(email="student@learngen.ai").first()
        if existing_user:
            print("[*] Database already contains seed data. Refreshing seed records...")
            # We can delete and re-seed or ensure everything is up to date
            db.query(Score).delete()
            db.query(Attempt).delete()
            db.query(Intervention).delete()
            db.query(LearningHistory).delete()
            db.query(TopicMastery).delete()
            db.query(CourseEnrollment).delete()
            db.query(Question).delete()
            db.query(Quiz).delete()
            db.query(Topic).delete()
            db.query(Course).delete()
            db.query(LearnerProfile).delete()
            db.query(User).delete()
            db.commit()

        print("[+] Creating Users...")
        # 1. Student User
        student = User(
            email="student@learngen.ai",
            hashed_password=hash_password("LearnGen123!"),
            full_name="Alex Chen",
            role="student",
            is_active=True
        )
        db.add(student)

        # 2. Instructor User
        instructor = User(
            email="instructor@learngen.ai",
            hashed_password=hash_password("LearnGen123!"),
            full_name="Dr. Sarah Miller",
            role="instructor",
            is_active=True
        )
        db.add(instructor)
        db.commit()

        print("[+] Creating Learner Profile for Alex Chen...")
        profile = LearnerProfile(
            user_id=student.id,
            preferred_difficulty="Medium",
            overall_mastery=68.5,
            target_goal="Master Algorithmic Optimization & ML",
            learning_style="Interactive Adaptive",
            streaks_count=5,
            total_quizzes_taken=4,
            total_time_spent_seconds=3420
        )
        db.add(profile)
        db.commit()

        print("[+] Creating Courses & Topics...")
        # Course 1: DSA
        dsa_course = Course(
            title="Data Structures & Algorithms in Python",
            code="CS201",
            description="Master fundamental and advanced data structures, algorithmic paradigms, time-space complexities, and problem-solving techniques.",
            category="Computer Science",
            difficulty_level="Intermediate",
            creator_id=instructor.id,
            is_published=True
        )
        db.add(dsa_course)

        # Course 2: ML
        ml_course = Course(
            title="Machine Learning Foundations & Neural Networks",
            code="AI301",
            description="Deep dive into mathematical foundations, loss functions, optimization, gradient descent, and deep neural network architectures.",
            category="Artificial Intelligence",
            difficulty_level="Advanced",
            creator_id=instructor.id,
            is_published=True
        )
        db.add(ml_course)

        # Course 3: Cloud
        cloud_course = Course(
            title="Cloud Computing & Distributed Systems",
            code="CS405",
            description="Architecting fault-tolerant, scalable distributed systems using containers, microservices, and distributed consensus protocols.",
            category="Cloud & DevOps",
            difficulty_level="Intermediate",
            creator_id=instructor.id,
            is_published=True
        )
        db.add(cloud_course)
        db.commit()

        # Enroll student in DSA and ML
        enrollment_dsa = CourseEnrollment(user_id=student.id, course_id=dsa_course.id, status="active")
        enrollment_ml = CourseEnrollment(user_id=student.id, course_id=ml_course.id, status="active")
        db.add_all([enrollment_dsa, enrollment_ml])
        db.commit()

        # Topics for DSA
        dsa_topics_data = [
            ("Arrays, Linked Lists & Pointers", "Memory layout, contiguous allocation, node pointers, and singly vs doubly linked lists.", 0, 25, ["Contiguous Memory", "Pointers", "Traversal"]),
            ("Stacks, Queues & Hash Maps", "LIFO/FIFO mechanisms, amortized O(1) hash lookups, collision resolution methods.", 1, 30, ["LIFO", "FIFO", "Hashing", "Collision Handling"]),
            ("Binary Trees, BSTs & Heaps", "Tree traversals (inorder, preorder, postorder), binary search invariants, and min/max heap properties.", 2, 40, ["Tree Traversal", "BST Property", "Heapify", "Priority Queues"]),
            ("Graph Algorithms: BFS, DFS & Shortest Path", "Graph representations, depth-first & breadth-first exploration, Dijkstra and topological sort.", 3, 45, ["Adjacency Matrix", "BFS", "DFS", "Dijkstra"]),
            ("Dynamic Programming Fundamentals", "Optimal substructure, overlapping subproblems, memoization vs tabulation techniques.", 4, 50, ["Memoization", "Tabulation", "State Transition", "Optimal Substructure"])
        ]

        dsa_topics = []
        for title, desc, idx, est, concepts in dsa_topics_data:
            t = Topic(
                course_id=dsa_course.id,
                title=title,
                description=desc,
                order_index=idx,
                estimated_minutes=est,
                key_concepts=concepts
            )
            db.add(t)
            dsa_topics.append(t)

        # Topics for ML
        ml_topics_data = [
            ("Supervised Learning & Regression Models", "Linear regression, cost functions, ordinary least squares, and logistic classification.", 0, 35, ["Linear Regression", "Cost Function", "Classification"]),
            ("Gradient Descent & Optimization", "Batch, stochastic, and mini-batch gradient descent; learning rates and momentum.", 1, 40, ["Learning Rate", "Convex Optimization", "SGD"]),
            ("Neural Networks & Backpropagation", "Perceptrons, activation functions (ReLU, Sigmoid), computational graphs, and chain rule.", 2, 50, ["Forward Pass", "Backprop", "Activation Functions", "Chain Rule"]),
            ("Regularization, Bias-Variance & Generalization", "L1/L2 regularization, dropout, cross-validation, and underfitting vs overfitting.", 3, 35, ["L1/L2 Norms", "Dropout", "Bias-Variance Tradeoff"])
        ]

        ml_topics = []
        for title, desc, idx, est, concepts in ml_topics_data:
            t = Topic(
                course_id=ml_course.id,
                title=title,
                description=desc,
                order_index=idx,
                estimated_minutes=est,
                key_concepts=concepts
            )
            db.add(t)
            ml_topics.append(t)

        db.commit()

        print("[+] Creating Diagnostic Quizzes and Question Bank...")
        # DSA Diagnostic Quiz
        dsa_diag_quiz = Quiz(
            course_id=dsa_course.id,
            title="CS201 Diagnostic Placement Exam",
            description="Comprehensive adaptive evaluation across all core DSA domains to baseline your mastery profile.",
            quiz_type="diagnostic",
            difficulty="Adaptive",
            total_questions=5,
            time_limit_minutes=15,
            is_generated_by_ai=False
        )
        db.add(dsa_diag_quiz)

        # DSA Practice Quiz for Topic 1
        dsa_t1_quiz = Quiz(
            course_id=dsa_course.id,
            topic_id=dsa_topics[0].id,
            title="Arrays & Linked Lists Mastery Quiz",
            description="Test your understanding of array indexing, node manipulation, and pointer updates.",
            quiz_type="practice",
            difficulty="Medium",
            total_questions=3,
            time_limit_minutes=10,
            is_generated_by_ai=False
        )
        db.add(dsa_t1_quiz)

        # DSA Reassessment Quiz for DP (Struggle topic)
        dsa_dp_reassessment = Quiz(
            course_id=dsa_course.id,
            topic_id=dsa_topics[4].id,
            title="Dynamic Programming Targeted Reassessment",
            description="Follow-up assessment after reviewing memoization and tabulation fundamentals.",
            quiz_type="reassessment",
            difficulty="Medium",
            total_questions=3,
            time_limit_minutes=8,
            is_generated_by_ai=False
        )
        db.add(dsa_dp_reassessment)
        db.commit()

        # Questions for DSA Diagnostic
        q1 = Question(
            quiz_id=dsa_diag_quiz.id,
            topic_id=dsa_topics[0].id,
            text="What is the worst-case time complexity of inserting an element at the beginning of a dynamic array of size N?",
            question_type="mcq",
            options=["O(1)", "O(log N)", "O(N)", "O(N^2)"],
            correct_answer="O(N)",
            explanation="Inserting at the front requires shifting all N existing elements one position to the right, yielding O(N) time complexity.",
            difficulty="Easy",
            points=10
        )

        q2 = Question(
            quiz_id=dsa_diag_quiz.id,
            topic_id=dsa_topics[1].id,
            text="Which data structure is most appropriate for verifying balanced parentheses in a mathematical expression?",
            question_type="mcq",
            options=["Queue", "Stack", "Binary Search Tree", "Max Heap"],
            correct_answer="Stack",
            explanation="A Stack adheres to Last-In-First-Out (LIFO), allowing opening brackets to be matched with the most recently encountered counterpart.",
            difficulty="Easy",
            points=10
        )

        q3 = Question(
            quiz_id=dsa_diag_quiz.id,
            topic_id=dsa_topics[2].id,
            text="In a valid Binary Search Tree (BST), which traversal order always visits nodes in monotonically ascending sorted order?",
            question_type="mcq",
            options=["Pre-order (Root, Left, Right)", "In-order (Left, Root, Right)", "Post-order (Left, Right, Root)", "Level-order (BFS)"],
            correct_answer="In-order (Left, Root, Right)",
            explanation="By visiting left subtree first, then current node, then right subtree, in-order traversal naturally outputs values in ascending order in a BST.",
            difficulty="Medium",
            points=10
        )

        q4 = Question(
            quiz_id=dsa_diag_quiz.id,
            topic_id=dsa_topics[3].id,
            text="Why can Dijkstra's algorithm fail to find the shortest path in a weighted directed graph?",
            question_type="mcq",
            options=[
                "If the graph contains cycles",
                "If edge weights are negative",
                "If the graph has more than 10,000 vertices",
                "If the graph is not strongly connected"
            ],
            correct_answer="If edge weights are negative",
            explanation="Dijkstra relies on a greedy premise that adding an edge always increases path length. Negative weights violate this, requiring Bellman-Ford.",
            difficulty="Hard",
            points=15
        )

        q5 = Question(
            quiz_id=dsa_diag_quiz.id,
            topic_id=dsa_topics[4].id,
            text="What are the two mandatory properties a problem must possess for Dynamic Programming to be applicable?",
            question_type="mcq",
            options=[
                "Optimal substructure and overlapping subproblems",
                "Greedy choice property and disjoint subproblems",
                "Logarithmic depth and divide-and-conquer symmetry",
                "Linear independence and monotonic bounds"
            ],
            correct_answer="Optimal substructure and overlapping subproblems",
            explanation="Dynamic Programming requires optimal substructure (optimal solution composed of optimal subsolutions) and overlapping subproblems (repeated calculations).",
            difficulty="Medium",
            points=10
        )

        # Questions for DP Reassessment
        dp_q1 = Question(
            quiz_id=dsa_dp_reassessment.id,
            topic_id=dsa_topics[4].id,
            text="In the 0/1 Knapsack problem, how does DP differ from a Fractional Knapsack greedy approach?",
            question_type="mcq",
            options=[
                "In 0/1 Knapsack items cannot be divided, so greedy choice does not guarantee an optimal solution.",
                "0/1 Knapsack is strictly linear O(N) while Fractional is NP-Hard.",
                "Fractional Knapsack requires 2D memoization tables.",
                "There is no difference; greedy works for both."
            ],
            correct_answer="In 0/1 Knapsack items cannot be divided, so greedy choice does not guarantee an optimal solution.",
            explanation="Because items cannot be partitioned, picking by maximum value-to-weight ratio can leave wasted capacity, necessitating DP exploration.",
            difficulty="Medium",
            points=10
        )

        dp_q2 = Question(
            quiz_id=dsa_dp_reassessment.id,
            topic_id=dsa_topics[4].id,
            text="What is the space-optimized storage needed to compute the Nth Fibonacci number via bottom-up tabulation?",
            question_type="mcq",
            options=["O(N)", "O(N^2)", "O(1)", "O(log N)"],
            correct_answer="O(1)",
            explanation="Since computing F(N) only depends on F(N-1) and F(N-2), we only need to maintain two variables instead of an array of size N.",
            difficulty="Easy",
            points=10
        )

        dp_q3 = Question(
            quiz_id=dsa_dp_reassessment.id,
            topic_id=dsa_topics[4].id,
            text="What is the primary trade-off between Top-Down Memoization and Bottom-Up Tabulation in DP?",
            question_type="mcq",
            options=[
                "Memoization incurs call stack overhead while Tabulation avoids recursion and can optimize space.",
                "Tabulation only works on trees, while memoization works on all graphs.",
                "Memoization solves subproblems in bottom-up order, while tabulation is depth-first.",
                "There is no functional or performance difference."
            ],
            correct_answer="Memoization incurs call stack overhead while Tabulation avoids recursion and can optimize space.",
            explanation="Top-down recursion with caching requires stack frames and can risk recursion depth limits, whereas bottom-up iterative tabulation runs sequentially with clear loop bounds.",
            difficulty="Hard",
            points=15
        )

        # Questions for Topic 1 Practice
        t1_q1 = Question(
            quiz_id=dsa_t1_quiz.id,
            topic_id=dsa_topics[0].id,
            text="In a doubly linked list, how many pointer updates are required to delete an interior node given a direct pointer to it?",
            question_type="mcq",
            options=["1", "2", "4", "O(N)"],
            correct_answer="2",
            explanation="You update node.prev.next = node.next and node.next.prev = node.prev, totaling 2 pointer reassignments.",
            difficulty="Medium",
            points=10
        )

        t1_q2 = Question(
            quiz_id=dsa_t1_quiz.id,
            topic_id=dsa_topics[0].id,
            text="What is the time complexity of locating an element by index in a singly linked list of size N?",
            question_type="mcq",
            options=["O(1)", "O(log N)", "O(N)", "O(N log N)"],
            correct_answer="O(N)",
            explanation="Unlike contiguous arrays that support O(1) random pointer arithmetic, linked lists must traverse from the head node one-by-one in O(N).",
            difficulty="Easy",
            points=10
        )

        t1_q3 = Question(
            quiz_id=dsa_t1_quiz.id,
            topic_id=dsa_topics[0].id,
            text="What causes amortized O(1) appending in dynamic array implementations (like Python list)?",
            question_type="mcq",
            options=[
                "Periodic geometric capacity doubling (e.g. 2x growth factor) distributes reallocation costs across all appends.",
                "Linked nodes are secretly allocated behind the scenes.",
                "Memory is never reallocated; it allocates infinite RAM on start.",
                "Python bytecode converts arrays to hash tables automatically."
            ],
            correct_answer="Periodic geometric capacity doubling (e.g. 2x growth factor) distributes reallocation costs across all appends.",
            explanation="When the buffer fills, a new array with 2x size is allocated. Because this costly O(N) copy happens rarely, the average cost per insert is O(1).",
            difficulty="Hard",
            points=15
        )

        # Questions for ML Topics
        ml_diag_quiz = Quiz(
            course_id=ml_course.id,
            title="AI301 Machine Learning Diagnostic",
            description="Assess your baseline knowledge in loss functions, backprop, and optimization.",
            quiz_type="diagnostic",
            difficulty="Adaptive",
            total_questions=3,
            time_limit_minutes=10,
            is_generated_by_ai=False
        )
        db.add(ml_diag_quiz)
        db.commit()

        ml_q1 = Question(
            quiz_id=ml_diag_quiz.id,
            topic_id=ml_topics[0].id,
            text="Which loss function is standard for multi-class classification with softmax output?",
            question_type="mcq",
            options=["Mean Squared Error (MSE)", "Categorical Cross-Entropy", "Huber Loss", "Hinge Loss"],
            correct_answer="Categorical Cross-Entropy",
            explanation="Categorical Cross-Entropy measures the distance between true one-hot distributions and predicted softmax probabilities.",
            difficulty="Easy",
            points=10
        )

        ml_q2 = Question(
            quiz_id=ml_diag_quiz.id,
            topic_id=ml_topics[1].id,
            text="What problem does momentum help overcome during gradient descent optimization?",
            question_type="mcq",
            options=[
                "Oscillations in high-curvature ravines and getting stuck in shallow local plateaus",
                "Overfitting on small training datasets",
                "Vanishing gradients in early layers of CNNs",
                "High memory footprint of mini-batches"
            ],
            correct_answer="Oscillations in high-curvature ravines and getting stuck in shallow local plateaus",
            explanation="Momentum incorporates an exponential moving average of past gradients, accelerating progress along gentle slopes while dampening perpendicular oscillations.",
            difficulty="Medium",
            points=10
        )

        ml_q3 = Question(
            quiz_id=ml_diag_quiz.id,
            topic_id=ml_topics[2].id,
            text="What is the mathematical foundation of backpropagation in deep neural networks?",
            question_type="mcq",
            options=[
                "Multivariate Chain Rule of Calculus applied recursively from output to input",
                "Fourier Transform decomposition",
                "Monte Carlo random sampling",
                "Bayes Theorem updating prior weights"
            ],
            correct_answer="Multivariate Chain Rule of Calculus applied recursively from output to input",
            explanation="Backpropagation applies the chain rule backward through the computational graph to compute partial derivatives of loss with respect to each parameter.",
            difficulty="Hard",
            points=15
        )

        db.add_all([q1, q2, q3, q4, q5, dp_q1, dp_q2, dp_q3, t1_q1, t1_q2, t1_q3, ml_q1, ml_q2, ml_q3])
        db.commit()

        print("[+] Setting up Topic Mastery & Historical Attempts for Student...")
        # Topic Mastery records for Alex Chen
        # Arrays: Mastered (88%)
        # Stacks: Proficient (76%)
        # Trees: Developing (62%)
        # Graphs: Developing (58%)
        # DP: Novice / Struggling (38%) -> Triggers Intervention!
        mastery_data = [
            (dsa_topics[0].id, 88.0, 0.9, 12, 11, 14.5, "mastered"),
            (dsa_topics[1].id, 76.0, 0.8, 10, 8, 18.0, "proficient"),
            (dsa_topics[2].id, 62.0, 0.7, 8, 5, 24.0, "developing"),
            (dsa_topics[3].id, 58.0, 0.6, 6, 3, 29.5, "developing"),
            (dsa_topics[4].id, 38.0, 0.4, 7, 2, 42.0, "novice"),  # Struggle topic
            # ML
            (ml_topics[0].id, 75.0, 0.75, 5, 4, 19.0, "proficient"),
            (ml_topics[1].id, 65.0, 0.65, 4, 3, 22.0, "developing"),
        ]

        for topic_id, score, conf, tot_q, cor, avg_t, status_str in mastery_data:
            tm = TopicMastery(
                user_id=student.id,
                topic_id=topic_id,
                mastery_score=score,
                confidence_level=conf,
                total_questions_attempted=tot_q,
                correct_count=cor,
                average_response_time=avg_t,
                status=status_str,
                last_assessed_at=utcnow()
            )
            db.add(tm)

        db.commit()

        # Create a completed diagnostic attempt
        attempt_dsa = Attempt(
            user_id=student.id,
            quiz_id=dsa_diag_quiz.id,
            status="completed",
            started_at=utcnow() - datetime.timedelta(days=2),
            completed_at=utcnow() - datetime.timedelta(days=2, minutes=-12),
            total_time_seconds=720,
            score=35.0,
            total_points=55,
            percentage=63.6,
            difficulty_level="Adaptive"
        )
        db.add(attempt_dsa)
        db.commit()

        # Add score responses for attempt
        score1 = Score(
            attempt_id=attempt_dsa.id,
            question_id=q1.id,
            user_id=student.id,
            selected_answer="O(N)",
            is_correct=True,
            response_time_seconds=14.2,
            points_awarded=10
        )
        score2 = Score(
            attempt_id=attempt_dsa.id,
            question_id=q2.id,
            user_id=student.id,
            selected_answer="Stack",
            is_correct=True,
            response_time_seconds=18.5,
            points_awarded=10
        )
        score3 = Score(
            attempt_id=attempt_dsa.id,
            question_id=q3.id,
            user_id=student.id,
            selected_answer="In-order (Left, Root, Right)",
            is_correct=True,
            response_time_seconds=22.1,
            points_awarded=10
        )
        score4 = Score(
            attempt_id=attempt_dsa.id,
            question_id=q4.id,
            user_id=student.id,
            selected_answer="If edge weights are negative",
            is_correct=True,
            response_time_seconds=35.0,
            points_awarded=15
        )
        score5 = Score(
            attempt_id=attempt_dsa.id,
            question_id=q5.id,
            user_id=student.id,
            selected_answer="Greedy choice property and disjoint subproblems",  # Wrong answer!
            is_correct=False,
            response_time_seconds=45.2,
            points_awarded=0
        )
        db.add_all([score1, score2, score3, score4, score5])

        # Active Struggle Intervention for Dynamic Programming
        intervention = Intervention(
            user_id=student.id,
            topic_id=dsa_topics[4].id,
            trigger_reason="Low mastery (38%) and incorrect identification of DP subproblem criteria",
            intervention_type="flashcards",
            content={
                "summary": "Dynamic Programming decomposes complex recursive problems into simpler sub-problems and caches answers. Key criteria: (1) Overlapping Subproblems, (2) Optimal Substructure.",
                "flashcards": [
                    {
                        "front": "What are the two essential prerequisites for applying Dynamic Programming?",
                        "back": "1. Optimal Substructure: Global optimal solution is built from optimal subproblems.\n2. Overlapping Subproblems: The same subproblems are computed repeatedly.",
                        "tip": "Think Fibonacci or shortest path: you reuse previous results!"
                    },
                    {
                        "front": "What is the difference between Memoization and Tabulation?",
                        "back": "Memoization is Top-Down (recursive + hash map/array cache). Tabulation is Bottom-Up (iterative table filled starting from base cases).",
                        "tip": "Top-down starts from N down to 0; bottom-up starts from 0 up to N."
                    },
                    {
                        "front": "How do you identify if a problem is Greedy vs Dynamic Programming?",
                        "back": "Greedy makes the locally optimal choice without backtracking. If a local choice might restrict a better global outcome (e.g. 0/1 knapsack), DP is required.",
                        "tip": "If choices have future constraints, Greedy usually fails."
                    }
                ],
                "recommended_action": "Review the flashcards, then take the targeted 3-question Reassessment Quiz."
            },
            is_resolved=False,
            reassessment_quiz_id=dsa_dp_reassessment.id,
            created_at=utcnow()
        )
        db.add(intervention)

        # Learning History records
        hist1 = LearningHistory(
            user_id=student.id,
            activity_type="diagnostic",
            title="Completed CS201 Diagnostic Placement Exam",
            reference_id=dsa_diag_quiz.id,
            details={"score": 35.0, "percentage": 63.6, "strengths": ["Arrays", "Stacks"], "weaknesses": ["Dynamic Programming"]},
            created_at=utcnow() - datetime.timedelta(days=2)
        )
        hist2 = LearningHistory(
            user_id=student.id,
            activity_type="intervention_triggered",
            title="Struggle detected in Dynamic Programming",
            reference_id=intervention.id,
            details={"trigger": "accuracy_below_50%", "topic": "Dynamic Programming Fundamentals"},
            created_at=utcnow() - datetime.timedelta(hours=4)
        )
        db.add_all([hist1, hist2])

        db.commit()
        print("[SUCCESS] LearnGen Database successfully seeded!")
        print(f"   Student Account: student@learngen.ai / LearnGen123!")
        print(f"   Instructor Account: instructor@learngen.ai / LearnGen123!")
        print(f"   Courses Seeded: {dsa_course.title}, {ml_course.title}, {cloud_course.title}")

    except Exception as e:
        db.rollback()
        print(f"[ERROR] Error seeding database: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
