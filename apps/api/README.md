<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Authentication configuration

The NestJS API owns authentication, Prisma access, password hashing, token signing,
refresh-token rotation, and Resend email delivery. The Next.js app communicates
with it through same-origin `/api/auth/*` handlers; session tokens are only
exchanged in HttpOnly cookies.

Configure the API values in `.env` using `.env.example` as a reference:

- `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`: distinct random values, each at
  least 32 characters.
- `FRONTEND_URL` (or the existing `WEB_ORIGIN`): the exact frontend origin.
- `RESEND_API_KEY` and `MAIL_FROM`: transactional email configuration.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: Google OAuth web application
  credentials. Register `${FRONTEND_URL}/api/auth/callback/google` as an
  authorized redirect URI in Google Cloud Console. The client secret is used
  only by the NestJS API.
- `DATABASE_URL` and `DIRECT_URL`: Prisma 8 database connections.
- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`: Upstash Redis
  REST credentials used for distributed rate limiting. Both are required; the
  API fails at startup without them. Create a database at
  https://console.upstash.com and copy the REST URL and token.

Generate each JWT secret independently with
`node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`.

Rate limiting is handled by `RateLimitModule`
(`src/common/rate-limit/`), a global guard backed by Upstash Redis sliding
windows. Requests are identified by the verified access-token subject when a
valid session cookie is present, otherwise by the first `X-Forwarded-For`
address (falling back to `X-Real-IP` then `req.ip`); configure the trusted
ingress to overwrite client-supplied forwarding headers. The default limit is
100 requests per minute per identifier, with stricter per-route limits on auth
endpoints via the `@RateLimit({ limit, window })` decorator and
`@SkipRateLimit()` to exempt a route. Counters are shared across instances and
keyed with an `rl:<NODE_ENV>:` prefix so preview and production deployments do
not share state. If Upstash is unreachable the guard logs a warning and allows
the request (fail open) with a 2s timeout.

Configure `API_BASE_URL` in the web app with the API origin, optionally including
`/api/v1`. Do not put database or Resend credentials in the web app environment.

## Learning API and M-Pesa

The learning API is mounted at `/api/v1/learning`. It provides a published-course
catalogue and course outline, instructor course/section/lesson authoring,
learner enrolments and lesson progress, assignment submissions and grading,
assessment result recording, notifications, and a role-aware dashboard
aggregate. Authenticated endpoints use the existing HttpOnly-cookie JWT
session and role guards.

Paid course enrolments can start an M-Pesa STK push through
`POST /api/v1/payments/enrolments/:enrolmentId/mpesa/stk-push`. Configure the
following values only in the NestJS API environment:

- `MPESA_ENV`: `sandbox` or `production`.
- `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, and
  `MPESA_PASSKEY`: credentials from Safaricom Daraja.
- `MPESA_CALLBACK_URL`: public API callback URL ending in
  `/api/v1/payments/mpesa/callback`. Use HTTPS in production.
- `MPESA_CALLBACK_TOKEN`: an independently generated random secret of at least
  32 characters. The API adds it to the callback URL and verifies it using a
  constant-time comparison. Successful callbacks are additionally confirmed
  against Safaricom's STK query API before an enrolment is activated.

Do not configure M-Pesa credentials in Next.js. The LMS schema is additive and
its migration is reviewed/applied with the Prisma CLI; check
`npx prisma migration status` before deployment.

The authentication schema is defined in `src/prisma/contract.prisma`. Regenerate
its checked-in contract types and plan additive migrations with:

```bash
npm run contract:emit --workspace=@riverpen-tutorials/api
npm run migration:plan --workspace=@riverpen-tutorials/api -- --name add-authentication
```

Review the migration package before applying it to any database.

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## File storage

Uploads never pass through the API (Vercel caps request bodies at ~4.5 MB and
has an ephemeral filesystem), so the API brokers **direct-to-provider**
uploads. There are two tiers:

- **Public assets → Cloudinary.** Profile images, course covers and other
  public images. Everything lives under the `riverpen-tutorials` root folder
  (`riverpen-tutorials/profile-images`, `riverpen-tutorials/course-covers`,
  `riverpen-tutorials/public`).
- **Private materials → Cloudflare R2.** Course PDFs, videos, documents and
  assignment submissions. The bucket is never public; downloads go through
  short-lived presigned GET URLs (10 minutes) issued after an authorization
  check (enrolled learner, course instructor, submission owner, or admin).

Required environment variables (see `.env.example`):

- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`

All of them are validated at startup; the API refuses to boot without them.

### Public asset flow (Cloudinary signed uploads)

1. `POST /api/v1/files/cloudinary/signature` (authenticated) with
   `{ "kind": "profile-image" | "course-cover" | "public", "fileName": "..." }`.
   Returns `{ cloudName, apiKey, signature, params, uploadUrl }`. The client
   POSTs the file directly to `uploadUrl` (Cloudinary's signed upload API)
   with those params — the API secret never leaves the server.
2. `POST /api/v1/files/cloudinary/confirm` with
   `{ "kind": ..., "publicId": "...", "fileName": "...", "target": "user-avatar" | "course-cover", "targetId": "..." }`.
   The API verifies the asset exists in our Cloudinary account via the Admin
   API, checks format and size limits (5 MB avatars, 10 MB covers, jpeg/png/webp),
   stores an `UploadedFile` record (`provider=CLOUDINARY`, `status=COMPLETE`),
   and — when `target` is set — writes `secure_url` to `User.avatarUrl` or
   `Course.thumbnailUrl` and destroys the previously stored asset so nothing
   is orphaned. Confirm is idempotent per `publicId`.
3. Reads: `GET /api/v1/files/:fileId` and `GET /api/v1/files/preview/:fileId`
   answer `302` redirects to the Cloudinary `secure_url`.

### Private material flow (R2 direct uploads)

1. `POST /api/v1/files/uploads/init` (authenticated) with
   `{ "fileName", "contentType", "sizeBytes", "purpose": "material" | "submission", "courseId"?, "lessonId"? }`.
   - `purpose: "material"` requires `courseId` and that the caller owns the
     course (or is an admin); `lessonId` must belong to the course.
   - `purpose: "submission"` is allowed for any authenticated user.
   - Files up to 100 MB return `{ fileId, mode: "single", uploadUrl }` — the
     client `PUT`s the bytes to `uploadUrl` with the declared `Content-Type`
     (it is bound into the signature).
   - Larger files return `{ fileId, mode: "multipart", uploadId, partSizeBytes }`;
     the client fetches per-part URLs from
     `POST /api/v1/files/uploads/multipart/part`, `PUT`s each part, then calls
     `POST /api/v1/files/uploads/multipart/complete` (or `/multipart/abort`).
   The server generates the object key
   (`private/courses/<courseId>/<lessonId|materials>/<uuid>-<name>` or
   `private/submissions/<userId>/<uuid>-<name>`); client-supplied paths are
   never trusted.
2. `POST /api/v1/files/uploads/complete` (single PUT) verifies via
   `HeadObject` that the object exists with the declared size and content
   type, checks magic bytes against the extension, then marks the
   `UploadedFile` record `COMPLETE`. Mismatches delete the object and the
   record. Both complete paths are idempotent.
3. Downloads: `GET /api/v1/files/private/:fileId` runs the existing
   enrollment/ownership authorization and answers `302` to a 10-minute
   presigned GET URL with an appropriate `Content-Disposition` (`inline` for
   PDF/image/audio/video so `<video>` seeking works via HTTP Range, `attachment`
   otherwise).
4. `DELETE /api/v1/files/:fileId` (owner or admin) removes the R2 object /
   Cloudinary asset and marks the record `DELETED`.

### R2 bucket configuration

Keep the bucket private (no public access / `r2.dev` URL). Apply this CORS
policy so browsers can PUT parts and GET with `Range`:

```json
[
  {
    "AllowedOrigins": [
      "https://your-frontend-domain.com",
      "http://localhost:3000"
    ],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["Content-Type", "Range", "Content-Disposition"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Add an R2 lifecycle rule to abort incomplete multipart uploads after 7 days
so abandoned uploads don't accumulate storage cost.

### Orphan cleanup (Cloudinary)

Every Cloudinary asset lives under the `riverpen-tutorials/` folder. Assets
can be orphaned when a signed upload is never confirmed, a confirm fails
after upload, or a `public`-kind asset is replaced. To clean them up:

```
POST /api/v1/files/cloudinary/cleanup-orphans   (admin only)
{ "dryRun": true }   # default — reports orphans without deleting
{ "dryRun": false }  # actually destroys the orphaned assets
```

The endpoint lists only resources under `riverpen-tutorials/` and deletes
those with no matching non-`DELETED` `UploadedFile.publicId`. Assets in any
other folder are never listed or touched. Run it periodically (e.g. weekly)
as an admin.

### Breaking changes for the frontend

- `POST /files/upload` and `POST /files/upload-private` (multipart through
  the API) are **removed** — they cannot work on serverless. Use the flows
  above instead.
- `thumbnail_url` / `avatarUrl` now receive a full `https://` Cloudinary URL
  instead of an `/api/v1/files/<id>` path.
- Private file references remain the file `id`; `GET /files/private/:id`
  still works (now a redirect to a presigned URL).

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

To add it to this project, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It installs `@nestjs/observe`, wires it into `AppModule` and `main.ts`, and writes the app key and secret into `.env`, which every `nest start` script (`start`, `start:dev`, `start:debug`) then loads. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand:

```bash
$ npm install @nestjs/observe
```

Then follow the [setup guide](https://docs.nestjs.com/observability/sdk) - it takes a single import and an app key.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
