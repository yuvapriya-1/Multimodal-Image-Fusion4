"""Authentication (Firebase ID tokens) and a small in-memory rate limiter."""
from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException

from config import get_settings


@dataclass
class User:
    uid: str
    email: str | None = None


def get_current_user(authorization: str | None = Header(default=None)) -> User:
    settings = get_settings()
    if not settings.auth_required:
        return User(uid="dev-user")  # local development only

    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Missing bearer token.", headers={"WWW-Authenticate": "Bearer"})
    token = authorization.split(" ", 1)[1].strip()
    try:
        from firebase_service import verify_id_token

        decoded = verify_id_token(token)
    except Exception:
        raise HTTPException(401, "Invalid or expired token.", headers={"WWW-Authenticate": "Bearer"})
    return User(uid=decoded["uid"], email=decoded.get("email"))


class RateLimiter:
    """Sliding window per user. Fine for one process; use Redis or a gateway for several."""

    def __init__(self, name: str, limit: int, window_s: int = 60):
        self.name, self.limit, self.window = name, limit, window_s
        self._hits: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def __call__(self, user: User = Depends(get_current_user)) -> User:
        now = time.monotonic()
        with self._lock:
            hits = self._hits[user.uid]
            while hits and now - hits[0] > self.window:
                hits.popleft()
            if len(hits) >= self.limit:
                retry = int(self.window - (now - hits[0])) + 1
                raise HTTPException(429, f"Too many {self.name} requests. Try again in {retry}s.",
                                    headers={"Retry-After": str(retry)})
            hits.append(now)
        return user
