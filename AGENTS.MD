# Hamtry architecture conventions

- Read [architecture](docs/architecture.md) and [folder structure](docs/folder-structure.md).
- Use JavaScript ES modules, native Web Components and the existing signal engine: `signal.get()`, `signal.set()`, `useEffect`. No additional framework in the native library.
- Keep reusable UI in library atoms, molecules and organisms; application-specific UI in app components, templates and pages. Import shared controls through `@hamtry/library`.
- Keep design tokens in the existing design system. React remains isolated in the design and document editors.
- Backend features use controller/service/repository boundaries where relevant. Preserve API and database contracts.
- Clean up listeners and WebGL resources on disconnect. Never commit secrets or generated dependencies.
- Keep docs and tests consistent with behavior. Run frontend/backend lint, tests and build before deployment.

- The `$` from `@hamtry/library` is a DOM query-all helper, not a Svelte auto-subscription. See the API contract before changing it.
- Explain library code in Mongolian comments. Keep guides and contracts synchronized with behavior changes.
- Tie 3D canvas lifecycle to component initialization and dispose it on destruction to prevent WebGL memory leaks.

## Commit and Push Cadence

- After a completed repository-changing prompt, verify, commit and push the work to the intended upstream branch.
- Skip commit and push for prompts that make no repository changes.
