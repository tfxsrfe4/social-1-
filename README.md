# Social App API

A REST API built with Node.js, Express and MongoDB. It includes account registration, email verification, token-based sessions, password recovery, Google sign-in, user profiles, following and privacy settings.

## Requirements

- Node.js 18 or newer
- MongoDB running locally or a MongoDB connection string
- npm

## Setup

1. Open this folder in VS Code.
2. Install packages:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env`.
4. Add your MongoDB connection string and token secrets to `.env`.
5. For email delivery, add SMTP settings. If SMTP is not configured, verification/reset codes are printed in the server terminal for local testing.
6. For Google sign-in, create a Google OAuth web client and set `GOOGLE_CLIENT_ID`.
7. Start the API:

   ```bash
   npm run dev
   ```

The API runs on `http://localhost:3000`.

## Main endpoints

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/verify-email` | Verify email with code |
| POST | `/api/auth/login` | Log in and create a session |
| POST | `/api/auth/refresh` | Rotate refresh token |
| POST | `/api/auth/logout` | Revoke refresh token |
| POST | `/api/auth/forgot-password` | Request password reset code |
| POST | `/api/auth/reset-password` | Set a new password |
| POST | `/api/auth/google` | Sign in with Google ID token |

### Users

All user endpoints require `Authorization: Bearer ACCESS_TOKEN`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/users/me` | Get current profile |
| PATCH | `/api/users/me` | Update profile/settings |
| GET | `/api/users/search?q=ali` | Search users |
| GET | `/api/users/suggestions` | Get suggested accounts |
| GET | `/api/users/:id` | Get a user's profile |
| POST | `/api/users/:id/follow` | Follow a user |
| DELETE | `/api/users/:id/follow` | Unfollow a user |

## Example request bodies

Register:

```json
{
  "name": "Ziad",
  "email": "ziad@example.com",
  "password": "StrongPass123"
}
```

Verify email:

```json
{
  "email": "ziad@example.com",
  "code": "123456"
}
```

Login:

```json
{
  "email": "ziad@example.com",
  "password": "StrongPass123"
}
```

Forgot password:

```json
{
  "email": "ziad@example.com"
}
```

Reset password:

```json
{
  "email": "ziad@example.com",
  "code": "123456",
  "newPassword": "NewStrongPass123"
}
```

Google sign-in:

```json
{
  "idToken": "GOOGLE_ID_TOKEN_FROM_CLIENT"
}
```

Update profile:

```json
{
  "name": "Ziad Gamal",
  "bio": "Computer Science student",
  "isPrivate": true
}
```

## Notes

- Access tokens are short-lived. Refresh tokens are stored as SHA-256 hashes and rotated on refresh.
- The refresh token is sent as an HTTP-only cookie. For local API testing, the refresh endpoint also accepts `refreshToken` in the request body.
- Passwords are hashed with bcrypt.
- Verification and reset codes are stored as hashes and expire after 10 minutes.
- Private profile responses hide profile details unless the viewer is the owner or already follows the account. This starter does not implement follow-request approval.
- Configure HTTPS, a strict production CORS origin, rate limiting, request validation, and stronger operational logging before production use.
