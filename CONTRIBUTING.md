# Contributing

Thank you for your interest in contributing to this project!

## Development Setup

1. Fork and clone the repository.
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env` and fill in required values.
4. Start the development server: `npm run dev` (frontend) and `npm run server` (backend).

## Running Tests

```bash
npm test
```

For a single test file:
```bash
npx vitest run path/to/test.ts
```

## Code Style

- We use **TypeScript** with strict mode enabled.
- Formatting is handled by **Prettier** (run `npx prettier --write .`).
- Linting is handled by **ESLint** (run `npx eslint . --ext .ts,.tsx`).
- Use 2-space indentation and single quotes.
- Write descriptive commit messages.

## Pull Request Guidelines

- Keep PRs focused and reasonably sized.
- Update documentation if you change behavior.
- Ensure all tests pass before submitting.
- Add tests for new features or bug fixes.
- Reference any related issues in the PR description.

Thank you for contributing!
