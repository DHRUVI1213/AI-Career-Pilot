# Shared client contract

The web and Expo clients use the same REST API root and Supabase access-token contract. The API's authoritative request validation and persisted response shapes are implemented in `backend/src/routes.js`; this document summarizes values that both clients should present consistently.

## Application status values

- `Applied`
- `Under Review`
- `Interview Scheduled`
- `Selected`
- `Rejected`

## Shared behavior

- Every `/api` request includes `Authorization: Bearer <Supabase access token>`.
- The resume upload uses `multipart/form-data` with a single `resume` PDF field; the maximum file size is 8 MiB.
- Job descriptions and interview answers are user-provided text; generated AI feedback is coaching and should not be presented as a hiring guarantee.
- Application dates use ISO `YYYY-MM-DD` strings. An empty interview date is sent as `null`.
- Learning task completion is changed with `PATCH /learning-tasks/:id` and `{ "completed": boolean }`.
- Both clients use the same Supabase project, so IDs and saved user-owned records are shared between devices.
