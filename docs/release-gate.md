# Quality gate for Parus preview

**Principle: decide scope → implement → independent checks → review → publish.**

1. Before coding, identify affected routes, data and permissions, plus a failing test or reproduction where practical.
2. Develop on the task branch. Include only the approved changes; do not send real inquiries during tests.
3. Run local static checks and inspect the diff. CI repeats them and the browser scenarios on branch pushes and pull requests without deploying, using read-only repository permissions.
4. For UI changes, verify actual desktop and mobile behavior separately; critical flows are home → category → product → basket, contacts, gallery, and navigation. Reject release if those checks fail or a required check could not run.
5. Review the exact commit, known limitations and external dependencies. Merge or publish only an agreed, verified commit. If a production change fails, revert that specific change through Git, not by rewriting history.

A review report must state:
- commit and affected routes;
- static and browser check results, distinguishing blocked/skipped checks;
- external integration status (not inferred from link markup);
- release decision and safe rollback reference.

This is a lightweight version of the guard/build/verifier pattern demonstrated in [Chat Builds a World](https://devpost.com/software/chat-builds-a-world) and the human approval pattern in [OpenAI Build Week](https://openai.com/build-week/). The preview has no autonomous publisher or third-party agent runtime.
