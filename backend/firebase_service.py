"""Firebase integration: ID-token verification (Auth) and result storage (Firestore + Cloud Storage).

firebase_admin is imported lazily so the API runs without it when Firebase is not used.
The Admin SDK bypasses security rules, so lock client access down in the Firebase console
(see README) and let only this backend touch the data.
"""
from __future__ import annotations

from config import Settings
from store import NotFound, check_ids


def init_firebase(settings: Settings) -> None:
    import firebase_admin
    from firebase_admin import credentials

    if firebase_admin._apps:
        return
    cred = (
        credentials.Certificate(settings.firebase_credentials_path)
        if settings.firebase_credentials_path
        else credentials.ApplicationDefault()
    )
    options = {"storageBucket": settings.firebase_storage_bucket} if settings.firebase_storage_bucket else {}
    firebase_admin.initialize_app(cred, options)


def verify_id_token(token: str) -> dict:
    from firebase_admin import auth

    return auth.verify_id_token(token)


class FirebaseStore:
    """Same interface as LocalStore. Metadata in Firestore, images in Cloud Storage."""

    def __init__(self):
        from firebase_admin import firestore, storage

        self._firestore = firestore
        self.db = firestore.client()
        self.bucket = storage.bucket()

    def _doc(self, uid: str, record_id: str):
        return self.db.collection("users").document(uid).collection("fusions").document(record_id)

    @staticmethod
    def _path(uid: str, record_id: str, name: str) -> str:
        return f"users/{uid}/fusions/{record_id}/{name}.png"

    def save(self, uid: str, record: dict, images: dict[str, bytes]) -> None:
        check_ids(uid, record["id"])
        for name, data in images.items():
            check_ids(uid, image=name)
            self.bucket.blob(self._path(uid, record["id"], name)).upload_from_string(data, content_type="image/png")
        self._doc(uid, record["id"]).set(record)

    def list(self, uid: str, limit: int = 50) -> list[dict]:
        check_ids(uid)
        query = (
            self.db.collection("users").document(uid).collection("fusions")
            .order_by("created_at", direction=self._firestore.Query.DESCENDING)
            .limit(limit)
        )
        return [d.to_dict() for d in query.stream()]

    def get(self, uid: str, record_id: str) -> dict:
        check_ids(uid, record_id)
        snap = self._doc(uid, record_id).get()
        if not snap.exists:
            raise NotFound("record not found")
        return snap.to_dict()

    def get_image(self, uid: str, record_id: str, name: str) -> bytes:
        check_ids(uid, record_id, name)
        blob = self.bucket.blob(self._path(uid, record_id, name))
        if not blob.exists():
            raise NotFound("image not found")
        return blob.download_as_bytes()

    def delete(self, uid: str, record_id: str) -> None:
        check_ids(uid, record_id)
        doc = self._doc(uid, record_id)
        if not doc.get().exists:
            raise NotFound("record not found")
        for blob in self.bucket.list_blobs(prefix=f"users/{uid}/fusions/{record_id}/"):
            blob.delete()
        doc.delete()
