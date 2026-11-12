<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# React Component Conventions

- Keep each component file focused on one exported component or one exported hook. Move additional components and hooks into separate files instead of declaring several in the same file.
- Within a component, prefer this declaration order from top to bottom:
  1. State hooks, derived values, variables, refs, and other non-effect hooks.
  2. Event handlers and helper functions used by the component.
  3. Effects such as `useEffect`.
  4. The returned UI.
