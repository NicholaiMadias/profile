"""Command line entry point. Live API use always requires explicit acknowledgement."""

from __future__ import annotations

import argparse
import json
import os
import sqlite3
import sys
from pathlib import Path

from executor import AgentError, DEFAULT_STRATEGY, LLMExecutor, STRATEGIES, Task, TaskExecutor, unique_object
from learning import LearningStore, evolve

MAX_TASK_BYTES = 192_000


def load_task(path: Path) -> Task:
    with path.open("rb") as fp:
        raw = fp.read(MAX_TASK_BYTES + 1)
    if len(raw) > MAX_TASK_BYTES:
        raise AgentError("Task JSON exceeds the input limit.")
    try:
        payload = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_object)
    except (ValueError, RecursionError):
        raise AgentError("Task file must be valid UTF-8 JSON with unique keys.") from None
    if type(payload) is not dict or set(payload) != {"category", "instruction", "evidence"} or type(payload["evidence"]) is not list:
        raise AgentError("Task JSON must have exactly category, instruction, and an evidence array.")
    return Task(payload["category"], payload["instruction"], tuple(payload["evidence"]))


def open_client():
    from openai import DefaultHttpxClient, OpenAI

    key = os.environ.get("OPENAI_API_KEY", "").strip()
    if not key:
        raise AgentError("Set OPENAI_API_KEY in the process environment; do not put it in a task file.")
    return OpenAI(
        api_key=key,
        base_url="https://api.openai.com/v1",
        timeout=45.0,
        max_retries=0,
        http_client=DefaultHttpxClient(trust_env=False, follow_redirects=False),
    )


def configure(client, memory=None, *, evidence_specialist=False):
    if os.environ.get("OPENAI_LOG", "").lower() == "debug":
        raise AgentError("Disable OPENAI_LOG=debug before submitting task content.")
    default = os.environ.get("OPENAI_MODEL", "gpt-5")
    return TaskExecutor(
        *(LLMExecutor(client, os.environ.get(f"OPENAI_{role.upper()}_MODEL", default))
          for role in ("planner", "writer", "critic")),
        memory=memory,
        specialist=LLMExecutor(client, os.environ.get("OPENAI_SPECIALIST_MODEL", default))
        if evidence_specialist else None,
    )


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state-dir", type=Path, default=Path(".agent-state"))
    commands = parser.add_subparsers(dest="command", required=True)
    run = commands.add_parser("run", help="Run a single bounded text task")
    run.add_argument("task", type=Path)
    run.add_argument("--allow-api", action="store_true", help="Acknowledge task and excerpts are sent to OpenAI")
    run.add_argument("--specialist", choices=("evidence",), help="Delegate excerpt review to one extra OpenAI call")
    run.add_argument("--learn", action="store_true", help="Use and update local aggregate strategy state")
    run.add_argument("--chroma", action="store_true", help="Enable local Chroma lesson similarity; also needs --learn")
    run.add_argument("--strategy", choices=STRATEGIES, help="Override the active reviewed strategy for this run")
    trial = commands.add_parser("evolve", help="Compare reviewed strategies on fixed fictional fixtures")
    trial.add_argument("--allow-api", action="store_true", help="Acknowledge benchmark usage is billed")
    trial.add_argument("--promote", action="store_true", help="Promote only if the held-out results improve without regression")
    commands.add_parser("rollback", help="Undo the current benchmark promotion")
    commands.add_parser("status", help="Show local strategy versions and aggregate run counts")
    commands.add_parser("skill-drafts", help="Print review-only checklists; never load them as code")
    args = parser.parse_args(argv)

    try:
        if args.command in ("run", "evolve") and not args.allow_api:
            raise AgentError("Use --allow-api only if you intend to send data and incur OpenAI API usage.")
        if args.command == "run":
            if args.chroma and not args.learn:
                raise AgentError("Chroma also requires explicit --learn.")
            task = load_task(args.task)
            memory = LearningStore(args.state_dir, chroma=args.chroma) if args.learn else None
            strategy = args.strategy or (memory.active() if memory else DEFAULT_STRATEGY)
            with open_client() as client:
                result = configure(client, memory, evidence_specialist=bool(args.specialist)).run(task, strategy)
            print(json.dumps(result, indent=2))
            return 0 if result["accepted"] else 3

        if args.command == "evolve":
            with open_client() as client:
                result = evolve(configure(client), LearningStore(args.state_dir), promote=args.promote)
        else:
            store = LearningStore(args.state_dir)
            if args.command == "rollback":
                result = {"active": store.rollback()}
            elif args.command == "skill-drafts":
                result = store.skill_drafts()
            else:
                result = store.status()
        print(json.dumps(result, indent=2))
        return 0
    except (AgentError, OSError, sqlite3.Error) as exc:
        # Filesystem and database messages can include private paths.
        print(str(exc) if isinstance(exc, AgentError) else "Local task file or learning state could not be accessed.", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
