# Model routing proposal for evaluation

This is a review and testing specification. It does not change the live router.

For verified quota remaining from 35% through 50%, use request-count targets:

| Route | Share |
| --- | ---: |
| Luna Medium | up to 3% |
| Terra Medium | 27% |
| Sol Medium | 2% |
| Astra Medium | 1% |
| Local Nexus | target 40% |
| Flexible pool | 27% |

The flexible pool selects Terra Medium, Luna Medium, or Local Nexus based on the task, with Luna capped at 3% of total requests across fixed and flexible allocations. If Luna uses less than 3%, allocate the unused share to Terra or Local Nexus. Track whether Local Nexus reaches its 40% goal. Treat these as allocation targets across requests, not guaranteed percentages for a small sample or limits on token spend. Confirm actual model and effort mappings before any live use. A verified quota, budget and privacy checks must independently approve any selected route; unknown quota or cost must fail closed.

## Evaluation and feedback

1. Run the proposed mix in shadow mode against identical held-out tasks alongside the existing deterministic router and a same-capability team.
2. Record the selected route, priority, independently checked task success, retries, total input and output tokens, cost, latency and local compute. Count accurate routing decisions separately from completed tasks.
3. Report allocation counts and uncertainty, quality, cloud tokens and cost per successful task. Compare actual work completed and quality before concluding that the mix saves resources.
4. For the local model's training, sample 50% of low-priority and 5% of high-priority cases for routing recommendations. Keep independent labels and held-out tasks separate from training. These recommendations do not authorize execution.
5. Review misroutes, resource limits and model availability before integrating. Provide feedback on the flexible pool's selection criteria and whether the fixed shares meet quality and cost goals.

The user requested Medium for cloud models; exact provider identifiers and supported effort levels remain to be verified.
