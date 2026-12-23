"""Exercise the handlers against in-memory SQLite, with Firebase stubbed out."""
from pathlib import Path
import sys
import unittest
from unittest.mock import MagicMock, patch

try:
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    import fastapi  # noqa: F401
except ImportError as error:
    raise unittest.SkipTest(f"backend requirements are not installed: {error}")

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import database  # noqa: E402

database.engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
with patch.dict(sys.modules, {"firebase_admin": MagicMock()}):
    import main  # noqa: E402
models = main.models

Session = sessionmaker(bind=database.engine)


class ProgressBehaviorTests(unittest.TestCase):
    def setUp(self):
        models.Base.metadata.drop_all(database.engine)
        models.Base.metadata.create_all(database.engine)
        self.db = Session()
        self.addCleanup(self.db.close)

    def test_first_sync_sets_the_level_from_xp(self):
        request = main.SyncRequest(user_id="a", added_xp=1000, game_state_passport={})
        self.assertEqual(main.sync_progress(request, {"uid": "a"}, self.db)["level"], 3)

    def test_two_learners_without_an_email_can_both_record_a_lesson(self):
        for uid in ("a", "b"):
            request = main.LessonCompletionRequest(user_id=uid, module_id="matrix-1", score=90, passed=True)
            main.record_lesson_completion(request, {"uid": uid}, self.db)
        self.assertEqual(self.db.query(models.LessonCompletion).count(), 2)


if __name__ == "__main__":
    unittest.main()
