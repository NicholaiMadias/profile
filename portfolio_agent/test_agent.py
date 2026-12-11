import json
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock

from portfolio_agent.__main__ import Agent, InvalidModelOutput, LLMCritic, LLMExecutor, Memory


def completion(text, *, finish="stop"):
    return SimpleNamespace(
        choices=[
            SimpleNamespace(
                finish_reason=finish, message=SimpleNamespace(content=text, refusal=None)
            )
        ]
    )


class AgentTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "memory.sqlite3"
        self.memory = Memory(self.path)
        self.addCleanup(self.memory.db.close)
        self.client = Mock()
        self.create = self.client.chat.completions.create
        self.agent = Agent(self.memory, LLMExecutor(self.client), LLMCritic(self.client))

    def test_promotes_improved_passing_draft_and_reuses_learning(self):
        self.create.side_effect = [
            completion("Initial draft"),
            completion('{"score": 6, "lesson": "Check client attribution."}'),
            completion("Check attribution before drafting."),
            completion("Revised draft"),
            completion('{"score": 7, "lesson": "Use a shorter headline."}'),
            completion("Next draft"),
            completion('{"score": 10, "lesson": "Keep the claims verifiable."}'),
        ]
        result = self.agent.run("Draft a bio", source="Approved facts")
        self.assertEqual(result["output"], "Revised draft")
        self.assertTrue(result["promoted"])
        self.assertEqual(result["score"], 7)
        critic_request = self.create.call_args_list[1].kwargs
        self.assertEqual(
            json.loads(critic_request["messages"][1]["content"]),
            {"task": "Draft a bio", "source": "Approved facts", "draft": "Initial draft"},
        )
        self.assertTrue(critic_request["response_format"]["json_schema"]["strict"])
        reopened = Memory(self.path)
        self.addCleanup(reopened.db.close)
        next_result = Agent(reopened, self.agent.executor, self.agent.critic).run("Next task")
        self.assertEqual(next_result["score"], 10)
        next_input = json.loads(self.create.call_args_list[5].kwargs["messages"][1]["content"])
        self.assertEqual(next_input["strategy"], "Check attribution before drafting.")
        self.assertEqual(next_input["lessons"], ["Check client attribution.", "Use a shorter headline."])

    def test_keeps_baseline_for_weaker_candidate(self):
        self.create.side_effect = [
            completion("Initial draft"),
            completion('{"score": 6, "lesson": "Use the source."}'),
            completion("Cross-check every claim."),
            completion("Weaker draft"),
            completion('{"score": 5, "lesson": "Check the audience."}'),
        ]
        before = self.memory.best_strategy("fast")
        result = self.agent.run("Draft a bio")
        self.assertEqual(result["output"], "Initial draft")
        self.assertFalse(result["promoted"])
        self.assertFalse(result["success"])
        self.assertEqual(self.memory.best_strategy("fast"), before)

    def test_invalid_or_incomplete_critic_does_not_update_memory(self):
        for review in (completion('{"score": 710, "lesson": "A lesson"}'),
                       completion('{"score": 7, "lesson": "A lesson"}', finish="length")):
            with self.subTest(review=review):
                self.create.side_effect = [completion("Draft"), review]
                with self.assertRaises(InvalidModelOutput):
                    self.agent.run("Draft a bio")
                self.assertEqual(self.memory.retrieve_lessons("fast"), [])

    def test_skip_improvement_records_only_baseline_review(self):
        self.create.side_effect = [
            completion("Draft"),
            completion('{"score": 4, "lesson": "Check scope."}'),
        ]
        result = self.agent.run("Draft a bio", strategy="careful", improve=False)
        self.assertFalse(result["success"])
        self.assertEqual(self.create.call_count, 2)
        self.assertEqual(self.memory.retrieve_lessons("careful"), ["Check scope."])
        self.assertEqual(self.memory.retrieve_lessons("fast"), [])
