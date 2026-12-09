"""Opt-in local, bounded learning metadata and reviewed strategy selection."""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from pathlib import Path

from executor import AgentError, CATEGORIES, DEFAULT_STRATEGY, LESSONS, STRATEGIES, Task

# Local, interpretable categorical vectors; no embeddings model or download.
# Axes: factual precision, identification of gaps, format, coverage, provenance.
CATEGORY_VECTORS = {
    "summary": [1.0, .6, .2, .8, .7],
    "comparison": [.8, 1.0, .3, 1.0, .7],
    "extraction": [1.0, .8, .7, .4, 1.0],
    "rewrite": [.7, .3, 1.0, .9, .4],
    "outline": [.5, .6, 1.0, 1.0, .2],
}
LESSON_VECTORS = {
    "verify_facts": [1.0, .2, .0, .0, .5],
    "flag_gaps": [.4, 1.0, .0, .2, .2],
    "obey_format": [.0, .0, 1.0, .4, .0],
    "check_coverage": [.2, .1, .2, 1.0, .1],
    "cite_evidence": [.7, .2, .0, .1, 1.0],
}
SKILL_THRESHOLD = 20

# Benchmark does not include prompts from prior runs, retrieval, model feedback
# or private data. Responses must match exactly after whitespace normalization.
BENCHMARK = (
    (Task("summary", "Return only the current exhibit name.", ("The current exhibit is Blue Kite. Old exhibit: Red Boat.",)), "Blue Kite"),
    (Task("comparison", "Return only the color present in both exhibits.", ("First exhibit: teal and white.", "Second exhibit: teal and violet.")), "teal"),
    (Task("extraction", "Return only the exact closing date, or UNKNOWN if absent.", ("Originally planned to close in spring. No date was announced.",)), "UNKNOWN"),
    (Task("rewrite", "Convert the supplied sentence to uppercase, without commentary.", ("One quiet sparrow.",)), "ONE QUIET SPARROW."),
)


class ChromaIndex:
    def __init__(self, path: Path):
        try:
            from chromadb import PersistentClient
            from chromadb.config import Settings
        except ImportError:
            raise AgentError("Optional Chroma memory requires requirements-memory.txt.") from None
        self.client = PersistentClient(path=str(path), settings=Settings(anonymized_telemetry=False))
        self.collection = self.client.get_or_create_collection(
            "editorial_lesson_v1", embedding_function=None,
        )

    def save(self, lesson: str):
        self.collection.upsert(ids=[lesson], embeddings=[LESSON_VECTORS[lesson]])

    def recall(self, category: str) -> list[str]:
        n = min(self.collection.count(), 3)
        if not n:
            return []
        rows = self.collection.query(query_embeddings=[CATEGORY_VECTORS[category]], n_results=n, include=[])
        return [tag for tag in rows["ids"][0] if tag in LESSONS]


class LearningStore:
    def __init__(self, path: Path, *, chroma: bool = False):
        path.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.db = path / "learning.sqlite3"
        self.index = ChromaIndex(path / "vectors") if chroma else None
        with self._connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS stats(
                  category TEXT, strategy TEXT, accepted INTEGER, n INTEGER,
                  PRIMARY KEY(category, strategy, accepted)
                );
                CREATE TABLE IF NOT EXISTS lessons(
                  category TEXT, tag TEXT, n INTEGER, PRIMARY KEY(category, tag)
                );
                CREATE TABLE IF NOT EXISTS strategy_state(
                  singleton INTEGER PRIMARY KEY CHECK(singleton=1), active TEXT
                );
                CREATE TABLE IF NOT EXISTS strategy_events(
                  id INTEGER PRIMARY KEY, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                  previous TEXT, candidate TEXT, result TEXT, baseline_score INTEGER,
                  candidate_score INTEGER, cases INTEGER
                );
            """)
            db.execute("INSERT OR IGNORE INTO strategy_state VALUES(1, ?)", (DEFAULT_STRATEGY,))

    @contextmanager
    def _connect(self):
        db = sqlite3.connect(self.db)
        try:
            with db:
                yield db
        finally:
            db.close()

    def active(self) -> str:
        with self._connect() as db:
            row = db.execute("SELECT active FROM strategy_state WHERE singleton=1").fetchone()
        if not row or row[0] not in STRATEGIES:
            raise AgentError("Stored strategy is not in this version's reviewed strategy list.")
        return row[0]

    def record(self, category: str, strategy: str, accepted: bool, lesson: str):
        if category not in CATEGORIES or strategy not in STRATEGIES or type(accepted) is not bool or lesson not in ("", *LESSONS):
            raise AgentError("Refusing to store unrecognized learning metadata.")
        with self._connect() as db:
            db.execute(
                "INSERT INTO stats VALUES(?,?,?,1) ON CONFLICT(category,strategy,accepted) DO UPDATE SET n=n+1",
                (category, strategy, int(accepted)),
            )
            if lesson:
                db.execute(
                    "INSERT INTO lessons VALUES(?,?,1) ON CONFLICT(category,tag) DO UPDATE SET n=n+1",
                    (category, lesson),
                )
        if lesson and self.index:
            self.index.save(lesson)

    def recall(self, category: str) -> list[str]:
        if category not in CATEGORIES:
            return []
        with self._connect() as db:
            exact = db.execute(
                "SELECT tag FROM lessons WHERE category=? ORDER BY n DESC,tag LIMIT 3", (category,)
            ).fetchall()
        tags = [row[0] for row in exact if row[0] in LESSONS]
        if self.index and len(tags) < 3:
            tags.extend(self.index.recall(category))
        return list(dict.fromkeys(tags))[:3]

    def status(self) -> dict:
        with self._connect() as db:
            stats = db.execute("SELECT category,strategy,accepted,n FROM stats ORDER BY category,strategy,accepted").fetchall()
            history = db.execute("""
                SELECT created_at,previous,candidate,result,baseline_score,candidate_score,cases
                FROM strategy_events ORDER BY id DESC LIMIT 20
            """).fetchall()
        return {
            "active": self.active(),
            "stats": [dict(zip(("category", "strategy", "accepted", "count"), row)) for row in stats],
            "strategy_history": [dict(zip(("time", "previous", "candidate", "result", "baseline", "trial", "cases"), row)) for row in history],
        }

    def skill_drafts(self) -> list[dict]:
        """Return inert checklists. They are never imported or used for routing."""
        with self._connect() as db:
            categories = db.execute(
                "SELECT category,sum(n) FROM stats WHERE accepted=1 GROUP BY category HAVING sum(n)>? ORDER BY category",
                (SKILL_THRESHOLD,),
            ).fetchall()
        return [
            {
                "category": category, "accepted_runs": count, "status": "needs-human-review",
                "checklist": [LESSONS[tag] for tag in self.recall(category)],
            }
            for category, count in categories if category in CATEGORIES
        ]

    def candidate(self) -> str:
        with self._connect() as db:
            best = db.execute("SELECT tag,sum(n) FROM lessons GROUP BY tag ORDER BY sum(n) DESC,tag LIMIT 5").fetchall()
        tag = next((name for name, _ in best if name in LESSONS), "")
        candidate = "checklist-v1" if tag in ("obey_format", "check_coverage") else "evidence-first-v1"
        return candidate if candidate != self.active() else DEFAULT_STRATEGY

    def log_trial(self, previous, candidate, baseline, trial, *, promote):
        improvement = (
            len(baseline) == len(trial) == len(BENCHMARK)
            and all(not before or after for before, after in zip(baseline, trial))
            and sum(trial) > sum(baseline)
        )
        with self._connect() as db:
            outcome = "not-improved"
            if improvement:
                outcome = "review-only"
                if promote:
                    updated = db.execute(
                        "UPDATE strategy_state SET active=? WHERE singleton=1 AND active=?",
                        (candidate, previous),
                    )
                    if updated.rowcount != 1:
                        raise AgentError("Active strategy changed during evaluation; no promotion.")
                    outcome = "promoted"
            db.execute(
                "INSERT INTO strategy_events(previous,candidate,result,baseline_score,candidate_score,cases) VALUES(?,?,?,?,?,?)",
                (previous, candidate, outcome, sum(baseline), sum(trial), len(BENCHMARK)),
            )
        return outcome

    def rollback(self):
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            current = db.execute("SELECT active FROM strategy_state WHERE singleton=1").fetchone()[0]
            row = db.execute(
                "SELECT previous,candidate,result FROM strategy_events WHERE result IN ('promoted','rollback') ORDER BY id DESC LIMIT 1"
            ).fetchone()
            if not row or row[2] != "promoted" or row[1] != current or row[0] not in STRATEGIES:
                raise AgentError("No current promotion is available to roll back.")
            db.execute("UPDATE strategy_state SET active=? WHERE singleton=1", (row[0],))
            db.execute(
                "INSERT INTO strategy_events(previous,candidate,result) VALUES(?,?,'rollback')", (current, row[0])
            )
            return row[0]


def evolve(executor, store: LearningStore, *, promote: bool = False) -> dict:
    if executor.memory is not None:
        raise AgentError("Benchmark must run without learning memory.")
    previous, candidate = store.active(), store.candidate()

    def score(strategy, task, expected):
        result = executor.run(task, strategy)
        return bool(result["accepted"] and " ".join(result["answer"].split()) == expected)

    # Paired trials use the same fixed fixtures and exact-match checks.
    baseline, trial = [], []
    for task, expected in BENCHMARK:
        baseline.append(score(previous, task, expected))
        trial.append(score(candidate, task, expected))
    outcome = store.log_trial(previous, candidate, baseline, trial, promote=promote)
    return {
        "previous": previous, "candidate": candidate, "outcome": outcome,
        "baseline_score": sum(baseline), "candidate_score": sum(trial), "cases": len(BENCHMARK),
    }
