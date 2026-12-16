# LibraSense | MSU Naawan E-Library

LibraSense is a library management and resource discovery frontend prototype designed for Mindanao State University at Naawan (MSU Naawan). It provides library users with access to catalog information, reservations and electronic resources, while supporting library personnel in managing circulation, cataloging and administrative oversight.

Developed as a CCC181 final project using fictional sample data and workflows based on the group's Software Requirements Specification (SRS).

## Project Links

- **Live application:** [LibraSense on Vercel](https://librasense-msun.vercel.app)
- **Source repository:** [LibraSense-Final-Project](https://github.com/marm3lllow/LibraSense-Final-Project)

## Features and Access Levels

| Access level | Users | Main features |
| --- | --- | --- |
| Level 1 | Students, faculty and staff | Dashboard, book search and availability, book categories, online reader, book reservation, My Library, favorites, search and reading history, notifications |
| Level 2 | Librarians and library staff | Operational dashboard, books management, circulation, reservations, member management, cataloging, archiving and penalties, subject to role permissions |
| Level 3 | Head librarian | Executive dashboard, collection oversight, inventory, circulation oversight, analytics, reports, archive review, staff and users, e-resources and accounts, audit history, policy settings and notifications |

### Key Workflows

- Browse and search the catalog, check availability, reserve eligible books and monitor borrowing records.
- Track current loans, due-soon reminders and overdue fines.
- Manage catalog records with librarian review, issue and return books, process reservations and record fine settlements.
- Review archive requests, monitor inventory, manage personnel and generate report previews and exports.
- Display recommended resources and aggregate reading and search activity from the available prototype data.
- Support responsive layouts for desktop, tablet and mobile devices.

## Technologies Used

| Technology | Purpose |
| --- | --- |
| React | Component-based user interface |
| TypeScript | Typed frontend development |
| Vite | Development server and production build |
| CSS | Responsive styling |
| Lucide React | Interface icons |
| Browser Local Storage | Prototype data persistence |
| ESLint | Static code quality checks |
| Git and GitHub | Version control and collaboration |
| GitHub Actions | Continuous integration checks |
| Docker and Docker Compose | Reproducible local application builds and container startup |
| Nginx | Serves compiled frontend assets inside the container |
| Vercel | Frontend hosting and Git-based deployments |

## Deployment

**Production URL:** <https://librasense-msun.vercel.app>

### Run locally for development

Prerequisites: Git, Node.js 24 and npm. Docker is not required for this method.

```bash
git clone https://github.com/marm3lllow/LibraSense-Final-Project.git
cd LibraSense-Final-Project
npm ci
npm run dev
```

Open <http://localhost:5173> (or the URL printed by Vite).

### Build and check the project

```bash
npm run lint
npm run build
```

The production build is generated in `dist/`. To preview it locally:

```bash
npm run preview
```

Open the URL printed in the terminal. Vercel builds the frontend from the repository using `npm run build` and serves the `dist` output; it does not run the Docker container.

## Run with Docker

Prerequisites: Docker Desktop (or Docker Engine with Docker Compose). Start Docker Desktop and ensure the engine is running before executing the commands. Run all commands from the project root.

### Option A — Docker Compose (recommended)

```bash
docker compose up --build -d
docker compose ps
```

Open <http://localhost:8080>.

View logs:

```bash
docker compose logs web
```

Stop and remove the Compose container and its project network:

```bash
docker compose down
```

After source changes, rebuild and start again using `docker compose up --build -d`.

### Option B — Docker CLI

Stop the Compose deployment first if it is using port 8080. Do not run both methods on the same port simultaneously.

```bash
docker build -t librasense:1.0 .
docker run -d --name librasense-standalone -p 8080:80 librasense:1.0
docker ps
```

Open <http://localhost:8080>. To stop and remove the standalone container:

```bash
docker stop librasense-standalone
docker rm librasense-standalone
```

### Docker configuration

- `Dockerfile`: Multi-stage build using Node.js 24 (Alpine) to compile the application and Nginx (Alpine) to serve the generated assets.
- `.dockerignore`: Excludes local dependencies, generated build output, Git metadata and environment files from the build context.
- `nginx.conf`: Serves the frontend on container port 80 and provides a single-page application fallback.
- `docker-compose.yml`: Defines the `web` service, `librasense:1.0` image, `librasense` container, and host-to-container port mapping `8080:80`.

### Docker troubleshooting

| Problem | Suggested check |
| --- | --- |
| Cannot connect to Docker | Open Docker Desktop and confirm the engine is running with `docker info`. |
| Container name already in use | Run `docker ps -a`. Inspect the conflicting container and rename it if it is an old, stopped container. |
| Port 8080 already in use | Check for an existing running container or local service using the port. Stop the conflicting service if appropriate. |
| Changes do not appear | Rebuild the image with `docker compose up --build -d`. |
| Page does not load | Check `docker compose ps` and `docker compose logs web`. |

## Demonstration Accounts

The application uses fictional demo identities for classroom testing. Use the demonstration credentials provided by the project team; never use real institutional credentials or personal data.

| Role | Demo ID |
| --- | --- |
| Student | `9000001` |
| Faculty | `FAC-001` |
| Staff | `STF-001` |
| Librarian | `LIB-001` |
| Library Staff | `LIB-002` |
| Head Librarian | `HEAD-001` |

## CI/CD and Collaboration

The project's Git-based delivery workflow is:

1. Create a feature or fix branch from `main`.
2. Implement and verify changes locally using `npm run lint` and `npm run build`.
3. Commit and push changes to GitHub.
4. Open a pull request targeting `main`.
5. Review GitHub Actions checks and the Vercel preview deployment before merging.
6. Merge approved changes into `main` and verify the Vercel production deployment.

GitHub Actions is used for continuous integration, while Vercel handles frontend deployment. Check the repository's **Actions** tab and pull request checks for actual CI results, and the Vercel **Deployments** page for preview and production status.

Useful repository locations: [GitHub Actions](https://github.com/marm3lllow/LibraSense-Final-Project/actions) and [Pull Requests](https://github.com/marm3lllow/LibraSense-Final-Project/pulls).

## Project Structure

```text
LibraSense-Final-Project/
├── .github/               # Repository automation configuration
├── public/                # Public static assets
├── src/
│   ├── assets/            # Application assets
│   ├── components/        # Shared components and dashboard layout
│   ├── data/              # Sample records and catalog data
│   ├── hooks/             # Reusable React hooks
│   ├── pages/             # Authentication and role-specific pages
│   ├── services/          # Frontend business logic and local persistence
│   ├── styles/            # Application stylesheets
│   └── types/             # TypeScript types
├── .dockerignore
├── Dockerfile
├── docker-compose.yml
├── nginx.conf
├── package.json
├── package-lock.json
├── vercel.json
└── README.md
```

## Prototype Scope and Limitations

- This release is a frontend-only academic prototype using fictional sample records. It does not require an Express server or PostgreSQL database.
- Accounts, transactions, preferences and related prototype records are stored or simulated in the browser. Data is not synchronized between devices, browsers or origins (including localhost:5173, localhost:8080 and Vercel).
- Authentication, permissions, audit records and policy enforcement are client-side demonstrations, not production-grade security controls. Do not enter actual student records, private credentials or confidential library information.
- Recommendation, analytics, cataloging and notification features demonstrate the available frontend workflows; they do not establish a production AI pipeline or a server-side notification service.
- Fine payments and waivers record simulated settlement details; the application does not process real payments. Lost-book settlement is not implemented as a separate workflow.
- Actual deployment for institutional use would require backend integration, centralized data storage, server-side access control, privacy safeguards and validation of library policies.

---

**LibraSense** — CCC181 Final Project | MSU Naawan
