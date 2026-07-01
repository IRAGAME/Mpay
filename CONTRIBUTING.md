# Contributing to MPay

We welcome contributions! Here's how to get started.

## Getting Started

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Development Setup

```bash
cp backend/.env.example backend/.env
docker compose -f backend/docker-compose.yml up -d
cd backend && npm install && node server.js
```

## Code Style

- Use ES6+ syntax
- Follow MVC pattern
- Add JSDoc comments for functions
- Write meaningful commit messages

## Reporting Issues

Include:
- Node.js version
- Steps to reproduce
- Expected vs actual behavior
- Relevant logs
