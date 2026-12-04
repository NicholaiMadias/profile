# LLM Task Executor

A real OpenAI Responses SDK example for bounded editorial tasks. LangGraph runs **planner → research → writer → critic → memory**. Research only selects evidence already in the task file. The critic scores drafts from 1 to 10; a score of at least 7 passes. The writer revises once below 7. A draft scored below 7 twice is withheld; the CLI exits with status 3. This is not an autonomous operator or a general-purpose tool runner.

## Run locally

Requires Python 3.11+ and, only for live model calls, an OpenAI API key configured in your process environment. A ChatGPT subscription does not provide API usage. Never put the key in task files, source control, or CLI arguments.

```sh
cd examples/llm-agent
python -m venv .venv
. .venv/bin/activate          # PowerShell: .\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m unittest -v        # Fake clients and a local HTTP mock; no API spend
python agent_cli.py run example-task.json --allow-api
```

All three stages default to `gpt-5`. Override with `OPENAI_MODEL`, or individually with `OPENAI_PLANNER_MODEL`, `OPENAI_WRITER_MODEL`, and `OPENAI_CRITIC_MODEL`. Use a model that supports strict structured output; a fixed model snapshot makes benchmark comparisons easier to interpret. The client uses the public OpenAI API, a 45-second per-request timeout, no transport retries, and at most **five** requests with 1,800 output tokens each per task. The run command prints JSON with the answer, acceptance, final critic score, number of attempts, strategy, and selected excerpt IDs.

Supply JSON with exactly `category`, `instruction`, and `evidence` (an array of strings). Categories are `summary`, `comparison`, `extraction`, `rewrite`, and `outline`, assigned by the operator. Input is limited to 4,000 task characters and five 2,500-character evidence excerpts. No shell, browser, file paths selected by the model, dynamic imports, API tool calls, or non-OpenAI retrieval. Treat model answers as drafts and independently verify important facts.

**Privacy:** `--allow-api` acknowledges that the instruction and supplied excerpts are sent to OpenAI. Do not send information that you are not allowed to share with the provider. Requests set `store=False`; that is not a guarantee of zero data retention under your API account's terms. The graph disables LangSmith tracing. No local task text, excerpts, draft, or critique content are stored by this program. If you redirect stdout, your own shell will persist the returned answer.

## Browser interface

From this directory, launch `python web_ui.py`, then open the exact loopback URL printed in your terminal (normally `http://127.0.0.1:8765`). Install the requirements above and configure `OPENAI_API_KEY` in the server process to run live tasks. The page never reads the key. It requires explicit consent on each submission, and shows the critic score and selected evidence. Only accepted drafts are displayed.

This interface is for **local use only**. Do not expose its port, reverse proxy it, or use it as a production web server. The public portfolio is not an API gateway. The browser interface does not save task history, update learning state, run benchmarks, or call tools.

## Delegate to one evidence specialist

```sh
python agent_cli.py run example-task.json --allow-api --specialist evidence
```

Use a task file containing evidence you are permitted to send to OpenAI. This flag adds exactly one dedicated OpenAI request between research and writing, increasing the maximum from five to six requests. Set `OPENAI_SPECIALIST_MODEL` to use a different compatible model. The specialist can select only supplied excerpt IDs and flag missing or contradictory evidence; its notes are untrusted input to the writer. It cannot call tools, spawn agents, or execute actions. A completed run reports `"specialists": ["evidence"]`. Benchmark runs do not use the specialist.

## Opt-in learning

```sh
python agent_cli.py run example-task.json --allow-api --learn
python agent_cli.py status
python agent_cli.py skill-drafts
```

Without `--learn` each run starts from the reviewed baseline and does not read or write local learning state. `--learn` uses the last approved strategy and aggregates verdict counts and allowlisted lesson IDs in a local SQLite database. Use `--state-dir /operator/chosen/path` before the command to choose a separate state directory. After **more than 20 accepted runs in a category**, `skill-drafts` prints a generic review-only checklist. It is not a Python module and cannot enroll or invoke new behavior.

For optional local similarity retrieval, install `requirements-memory.txt` and add `--learn --chroma`. Chroma stores only fixed, curated editorial-dimension vectors for allowed lesson IDs. It does not initialize its default embedding model, call an embedding API, or embed prompt text. A run uses at most three hints, preferring exact-category frequency. The writer treats hints as untrusted guidance. Delete the selected state directory yourself if you want to reset local state.

## Evaluate and roll back a strategy

```sh
python agent_cli.py evolve --allow-api
python agent_cli.py evolve --allow-api --promote
python agent_cli.py rollback
```

The evaluator chooses among checked-in strategy versions using aggregate lesson counts, then compares it with the active version on four fixed fictional cases ordered as pairs. Memory is disabled during these trials. Deterministic exact-match scoring accepts only critic-approved answers; ties or any case regression block promotion. Promotion requires a deliberate `--promote`. The benchmark costs **24–40** Responses requests, depending on revisions. The SQLite record stores only aggregate scores and version IDs. This intentionally small benchmark will drift with model changes and is not sufficient evidence for broad live performance. A rollback restores the version before the current promotion.

The following is an **inactive example** for an optional report-only nightly run, not installed by this project. It uses API credits and does not promote a strategy or perform actions. Review the cost and provide the environment securely before enabling anything; never put the API key in crontab.

```cron
# 0 2 * * * cd /path/to/profile/examples/llm-agent && /path/to/venv/bin/python agent_cli.py --state-dir /private/task-executor-state evolve --allow-api
```

References: [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create), [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [LangGraph Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api), [Chroma collection queries](https://docs.trychroma.com/docs/querying-collections/query-and-get).
