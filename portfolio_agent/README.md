# Portfolio Agent

Draft website copy, profile updates, or engineering plans from the command line. The agent sends the task and any supplied context to the OpenAI API. Use a short UTF-8 brief containing facts approved for use. Keep credentials, private contact details, and internal client data out of the brief.

## Run locally

Requires Python 3.10+ and a project API key in the local `OPENAI_API_KEY` environment variable.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r portfolio_agent/requirements.txt
python -m portfolio_agent "Draft a GitHub profile introduction for a senior platform engineer" --context approved-facts.txt --strategy careful
```

The default model is `gpt-5`. Override it with `OPENAI_MODEL` or `--model`. Use `--no-improve` to make only two completions. A score below 7 produces exit code 2 and leaves the draft visible for revision.

The critic scores the draft against the original task and source material. Below 7, the agent can propose one revised prompt, rerun the same task and compare the scores. It promotes the revised prompt only when the score improves and reaches 7. A run uses at most five completions before SDK retries. Promotion reflects the judge's score on that task. Review the draft and verify factual claims before publishing.

The local SQLite file records versioned prompts, scores and critic lessons. It excludes direct copies of the input task, source, and draft. Use `--state` to choose a separate file for unrelated work. The runner produces text and has no publishing or account tools.

```bash
python -m unittest discover -s portfolio_agent -p 'test_*.py'
```
