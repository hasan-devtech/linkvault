# LinkVault

A lightweight URL shortening REST API built with Node.js
and PostgreSQL without external web frameworks.

The project focuses on understanding backend engineering
fundamentals, HTTP communication, database persistence,
security, and automated testing.

## Features

- Create shortened URLs.
- Redirect short codes to their original URLs.
- Persistent storage using PostgreSQL.
- Cryptographically generated short codes.
- Automatic retry on short code collisions.
- URL validation and normalization.
- UTF-8-safe request body handling.
- Request body size limit of 10 KiB.
- HTTP method and Content-Type validation.
- Environment-based configuration.
- Database migrations.
- Separation of database permissions.
- Unit and integration testing.
- Basic error handling and logging.

## Tech Stack

- Node.js
- PostgreSQL
- node-postgres (pg)
- node-pg-migrate
- dotenv
- Node.js Test Runner
- Git

## Architecture

The application follows a layered architecture:

Client
  -> HTTP Server
  -> Service Layer
  -> Repository Layer
  -> PostgreSQL

- HTTP Layer: Routing, validation, and HTTP responses.
- Service Layer: Business logic and collision handling.
- Repository Layer: Database access and SQL queries.
- Database Layer: PostgreSQL connection pooling.

## Project Structure

```text
LinkVault/
├── migrations/
├── src/
│   ├── repositories/
│   │   └── linkRepository.js
│   ├── services/
│   │   ├── linkService.js
│   │   └── linkService.test.js
│   ├── utils/
│   │   └── generateShortCode.js
│   ├── db.js
│   ├── server.js
│   ├── server.test.js
│   └── start.js
├── .env.example
├── .env.test.example
├── .env.migrate.example
├── .env.migrate.test.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

## Getting Started

### Prerequisites

- A supported Node.js version
- npm
- PostgreSQL
- Git

### 1. Clone the repository

Clone this repository and navigate into the project directory.

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure environment variables

Create the following files using their corresponding
example templates:

| Template | Environment File |
|---|---|
| .env.example | .env |
| .env.test.example | .env.test |
| .env.migrate.example | .env.migrate |
| .env.migrate.test.example | .env.migrate.test |

Update the database credentials and server configuration.

Never commit actual environment files or database credentials.

### 4. Prepare PostgreSQL

Create two databases:

- linkvault
- linkvault_test

Configure separate database roles for application execution
and database migrations.

The application role requires SELECT and INSERT permissions
on the links table, along with any required schema and
sequence permissions.

The test role also requires DELETE permission for test cleanup.

The migration role must have the necessary permissions to
create and modify database objects.

### 5. Run database migrations

```bash
npm run migrate:up
npm run migrate:test
```

Ensure that the application and test roles have the required
permissions on the objects created by the migrations.

### 6. Start the application

```bash
npm start
```

Default server address:

http://127.0.0.1:3000

## API Documentation

### Health Check

GET /health

Response: 200 OK

```json
{
  "status": "ok"
}
```

This endpoint checks whether the HTTP server is running.

### Create a Short URL

POST /links

Required header:

Content-Type: application/json

Request body:

```json
{
  "url": "https://example.com/article"
}
```

Response: 201 Created

```json
{
  "originalUrl": "https://example.com/article",
  "shortCode": "aabb1234"
}
```

The returned short code is generated dynamically.

### Redirect to Original URL

GET /:shortCode

Example:

GET /aabb1234

Response: 302 Found

Location: https://example.com/article

If the short code does not exist, the API returns
404 Not Found.

## HTTP Status Codes

| Status | Description |
|---|---|
| 200 | OK |
| 201 | Created |
| 302 | Found |
| 400 | Invalid request body |
| 404 | Resource not found |
| 405 | Method not allowed |
| 413 | Request body too large |
| 415 | Unsupported media type |
| 422 | Invalid or unsupported URL |
| 500 | Internal server error |

## Testing

Run the automated tests:

```bash
npm test
```

The project includes:

- Unit tests for service logic.
- Short code collision handling tests.
- Database error propagation tests.
- HTTP integration tests.
- PostgreSQL integration tests.
- Request body boundary tests.
- HTTP method validation tests.
- Content-Type validation tests.

Integration tests use a separate test database and a
dynamically assigned HTTP port to avoid port conflicts.

## Security

The project implements:

- Parameterized SQL queries.
- Cryptographically generated short codes.
- HTTP and HTTPS protocol validation.
- Request body size limitations.
- Restricted database permissions.
- Environment-based credential management.
- Generic internal error responses.

This project is an educational backend implementation.
Additional abuse prevention, rate limiting, monitoring,
and HTTPS configuration are required before public deployment.

## Available Commands

| Command | Description |
|---|---|
| npm start | Start the application |
| npm test | Run automated tests |
| npm run migrate:up | Apply development migrations |
| npm run migrate:down | Roll back a development migration |
| npm run migrate:test | Apply test database migrations |
| npm run migrate -- create migration-name | Create a migration |

## Roadmap

- [x] Core URL shortening API
- [x] PostgreSQL integration
- [x] Database migrations
- [x] Input validation
- [x] HTTP request handling
- [x] Automated testing
- [x] Environment configuration
- [ ] Docker containerization
- [ ] Docker Compose
- [ ] CI/CD with GitHub Actions
- [ ] Production deployment

## License

ISC