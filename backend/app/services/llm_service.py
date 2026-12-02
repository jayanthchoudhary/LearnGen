import os
import json
import re
from typing import List, Dict, Any, Optional
from backend.app.core.config import settings

class LLMService:
    def __init__(self):
        self.gemini_key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY", "")
        self.openai_key = settings.OPENAI_API_KEY or os.getenv("OPENAI_API_KEY", "")
        self.provider = settings.DEFAULT_LLM_PROVIDER.lower()
        self.model_name = settings.LLM_MODEL_NAME

    def _call_gemini(self, prompt: str, system_instruction: str = "") -> str:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=self.gemini_key)
            full_prompt = f"{system_instruction}\n\n{prompt}" if system_instruction else prompt
            
            models_to_try = [self.model_name or "gemini-3.5-flash", "gemini-3.5-flash-lite"]
            for m in models_to_try:
                try:
                    response = client.models.generate_content(
                        model=m,
                        contents=full_prompt
                    )
                    if response and response.text:
                        return response.text
                except Exception as inner_err:
                    print(f"[Gemini Model {m} Notice]: {inner_err}, attempting fallback model...")
            return ""
        except Exception as e:
            print(f"[Gemini Error]: {e}, falling back to pedagogical heuristic generator.")
            return ""

    def _call_openai(self, prompt: str, system_instruction: str = "") -> str:
        try:
            from openai import OpenAI
            client = OpenAI(api_key=self.openai_key)
            messages = []
            if system_instruction:
                messages.append({"role": "system", "content": system_instruction})
            messages.append({"role": "user", "content": prompt})
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=messages,
                temperature=0.7
            )
            return response.choices[0].message.content
        except Exception as e:
            print(f"[OpenAI Error]: {e}, falling back to pedagogical heuristic generator.")
            return ""

    def _generate_raw(self, prompt: str, system_instruction: str = "") -> str:
        if self.gemini_key:
            res = self._call_gemini(prompt, system_instruction)
            if res:
                return res
        if self.openai_key:
            res = self._call_openai(prompt, system_instruction)
            if res:
                return res
        return ""

    def generate_tutor_response(
        self,
        course_title: str,
        topic_title: str,
        query: str,
        context_chunks: List[Dict[str, Any]],
        chat_history: Optional[List[Dict[str, str]]] = None
    ) -> Dict[str, Any]:
        """
        Grounded Socratic AI Tutor response.
        Uses retrieved context passages to ground the answer and provide concrete source citations.
        """
        context_text = "\n\n".join([
            f"[Source {i+1}: {c.get('file_name', 'Doc')}, Page {c.get('page', 1)}]\n{c.get('content', '')}"
            for i, c in enumerate(context_chunks)
        ])

        system_instruction = (
            "You are LearnGen's expert AI Tutor. Your role is to explain concepts clearly, "
            "encourage active learning using the Socratic method, break down mathematical/algorithmic steps, "
            "and strictly ground your response in the provided course materials whenever relevant. "
            "Keep your explanations engaging, concise, and structured with bullet points or code snippets."
        )

        history_str = ""
        if chat_history:
            history_str = "\n".join([f"{msg.get('role', 'user')}: {msg.get('content', '')}" for msg in chat_history[-4:]])

        prompt = f"""
Course: {course_title}
Topic: {topic_title}

Context from Course Documents:
{context_text if context_text else "No uploaded documents found. Use core foundational principles of the subject."}

Recent Conversation History:
{history_str}

Learner's Question:
{query}

Provide a thoughtful, structured educational explanation. Reference specific concepts or formulas where applicable.
End with one thought-provoking follow-up question or micro-challenge to test their understanding.
"""
        raw_response = self._generate_raw(prompt, system_instruction)

        if not raw_response:
            # Pedagogical fallback synthesis
            raw_response = self._heuristic_tutor_response(course_title, topic_title, query, context_chunks)

        followups = [
            f"Can you explain the trade-off in {topic_title} with a minimal example?",
            f"What is the edge case when applying this to empty or single-element inputs?",
            "Would you like an adaptive practice question on this concept?"
        ]

        return {
            "answer": raw_response,
            "sources": context_chunks[:3],
            "suggested_followups": followups,
            "pedagogical_mode": "socratic_adaptive"
        }

    def _heuristic_tutor_response(
        self,
        course_title: str,
        topic_title: str,
        query: str,
        context_chunks: List[Dict[str, Any]]
    ) -> str:
        q_lower = query.lower()
        
        # Grounding excerpt from uploaded materials if available
        grounded_excerpt = ""
        if context_chunks:
            top_chunk = context_chunks[0]
            grounded_excerpt = (
                f"\n\n**Grounded Material ({top_chunk.get('file_name')}, Page {top_chunk.get('page')}):**\n"
                f"> \"{top_chunk.get('content')[:250]}...\"\n"
            )

        if "why" in q_lower or "how" in q_lower or "explain" in q_lower:
            return (
                f"### Understanding {topic_title} ({course_title})\n\n"
                f"To understand **{query.strip('?')}**, let's analyze the underlying mechanism:\n\n"
                f"1. **Core Mechanism:** In {topic_title}, optimal solutions depend on state transitions and preserving invariants. "
                f"Every step guarantees that the data structures maintain their validity.\n"
                f"2. **Operational Efficiency:** When we execute operations in this domain, we balance time complexity against auxiliary space overhead.\n"
                f"3. **Practical Application:** In real-world software architecture, this prevents memory bottlenecks and unnecessary recomputation."
                f"{grounded_excerpt}\n\n"
                f"**Self-Check Challenge:** Can you identify what would happen if the base case or boundary condition is omitted?"
            )
        else:
            return (
                f"### Overview of {topic_title}\n\n"
                f"Regarding your question on **{query.strip('?')}**:\n\n"
                f"- **Key Definition:** {topic_title} provides the structural foundation for solving complex algorithmic problems systematically.\n"
                f"- **Key Insight:** Always verify your inputs, identify whether overlapping subproblems exist, and check the recursion depth or memory limits."
                f"{grounded_excerpt}\n\n"
                f"**Next Step:** Try solving a practice question on this topic or asking me to trace through a specific input."
            )

    def generate_adaptive_quiz(
        self,
        course_title: str,
        topic_title: str,
        difficulty: str,
        num_questions: int,
        context_chunks: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        """
        Generates context-grounded multiple-choice questions with 4 options,
        correct answer, explanation, and points.
        """
        context_text = "\n\n".join([c.get("content", "") for c in context_chunks[:3]])

        prompt = f"""
Generate {num_questions} high-quality educational multiple choice questions for the course "{course_title}" on the topic "{topic_title}".
Target Difficulty: {difficulty}

Relevant Reference Text:
{context_text if context_text else "Use standard university curriculum principles for this topic."}

Return ONLY valid JSON matching this exact structure:
[
  {{
    "text": "Clear question text?",
    "question_type": "mcq",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correct_answer": "Option A",
    "explanation": "Clear explanation of why this is correct and why other options are incorrect.",
    "difficulty": "{difficulty}",
    "points": 10
  }}
]
"""
        raw_response = self._generate_raw(prompt, "You are a professional educational assessment creator. Output valid JSON only.")

        if raw_response:
            try:
                # Clean markdown fences if present
                clean_json = re.sub(r"^```json\s*", "", raw_response.strip(), flags=re.MULTILINE)
                clean_json = re.sub(r"^```\s*", "", clean_json, flags=re.MULTILINE)
                clean_json = clean_json.strip()
                data = json.loads(clean_json)
                if isinstance(data, list) and len(data) > 0:
                    return data
            except Exception as e:
                print(f"[LLM JSON Parse Error]: {e}")

        # Fallback question generation if LLM is not configured or failed
        return self._heuristic_quiz_generation(course_title, topic_title, difficulty, num_questions)

    def _heuristic_quiz_generation(
        self,
        course_title: str,
        topic_title: str,
        difficulty: str,
        num_questions: int
    ) -> List[Dict[str, Any]]:
        questions = []
        templates = [
            (
                f"What is the primary architectural invariant in {topic_title}?",
                [
                    f"Maintaining balance and consistent state transitions across all operations.",
                    f"Enforcing strictly quadratic O(N^2) memory footprint.",
                    f"Eliminating all boundary condition checks.",
                    f"Converting all recursive workflows into non-deterministic branches."
                ],
                f"Maintaining balance and consistent state transitions across all operations.",
                f"In {topic_title}, preserving state consistency ensures predictable asymptotic performance.",
                10
            ),
            (
                f"Which approach provides optimal resource utilization when handling {topic_title}?",
                [
                    f"Utilizing memoization or iterative tabulation to cache redundant computations.",
                    f"Repeatedly allocating fresh buffers on every function invocation.",
                    f"Ignoring garbage collection thresholds.",
                    f"Executing brute-force exponential exploration without early exit."
                ],
                f"Utilizing memoization or iterative tabulation to cache redundant computations.",
                f"Caching intermediate subproblem results prevents exponential time explosion.",
                10 if difficulty != "Hard" else 15
            ),
            (
                f"In the context of {course_title}, what is the critical edge case to evaluate in {topic_title}?",
                [
                    f"Empty collections, single-node graphs, or null boundary states.",
                    f"Inputs that have already been perfectly pre-sorted.",
                    f"Environments with infinite virtual memory.",
                    f"Variables that never change."
                ],
                f"Empty collections, single-node graphs, or null boundary states.",
                f"Edge cases like null references or 0-size inputs are the most common source of runtime bugs in {topic_title}.",
                10
            ),
            (
                f"How does difficulty scaling impact the performance constraints of {topic_title}?",
                [
                    f"Higher difficulty scenarios require minimizing auxiliary space from O(N) to O(1).",
                    f"Higher difficulty permits unbounded memory growth.",
                    f"Higher difficulty removes all validation rules.",
                    f"There is no difference in theoretical bounds."
                ],
                f"Higher difficulty scenarios require minimizing auxiliary space from O(N) to O(1).",
                f"Advanced mastery tests your ability to optimize both time and auxiliary space constraints.",
                15
            ),
            (
                f"When implementing {topic_title}, why is input sanitization and invariant validation essential?",
                [
                    f"It prevents corrupted pointer references and undefined state transitions.",
                    f"It guarantees the compiler executes in constant time.",
                    f"It bypasses all system interrupts.",
                    f"It converts dynamic types into compiled binaries automatically."
                ],
                f"It prevents corrupted pointer references and undefined state transitions.",
                f"Validating state invariants guarantees stability and correctness.",
                10
            )
        ]

        for i in range(min(num_questions, len(templates))):
            text, opts, correct, expl, pts = templates[i]
            questions.append({
                "text": text,
                "question_type": "mcq",
                "options": opts,
                "correct_answer": correct,
                "explanation": expl,
                "difficulty": difficulty if difficulty != "Adaptive" else ("Easy" if i == 0 else ("Medium" if i < 3 else "Hard")),
                "points": pts
            })

        return questions

llm_service = LLMService()

