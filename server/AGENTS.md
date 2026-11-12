# AGENTS.md

## Open-source libraries

- Before implementing a new feature, check whether suitable open-source libraries are available and suggest relevant options to the developer.

## Code organization

- Put utility functions in separate files. Prefer grouping related utilities by feature.
- Keep exactly one class per file, with the class name matching the file name. Move any additional classes to their own files and import them where needed.
- For functions longer than 70 lines, separate logical sections with a blank line to improve readability, and add descriptive comments where useful.

## Production data: NestJS Observe

This app reports its traces, errors, logs and metrics to [NestJS Observe](https://observe.nestjs.com) through `ObserveModule` in `src/app.module.ts`. Its key pair comes from `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in `.env`, which `npx @nestjs/observe link` writes.

When a task depends on how the app behaves in production - an error users hit, a slow endpoint, a failing job, whether a release made things worse - work from that data, not from the code alone:

- The Observe MCP server answers those questions directly: errors with their traces and logs, slow operations, jobs, and what a release changed (`find_regressions`, `diff_release`). It is included on the Pro plan and above. In Claude Code: `claude mcp add observe --transport http https://observe-api.nestjs.com/mcp`, and the client opens a browser to approve. Other clients: https://www.observe.nestjs.com/documentation/mcp
- Without it, the user can open the request or error in the Observe dashboard and click **Copy agent prompt**, which hands over that page's trace, stack and logs as text.
