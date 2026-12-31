"""Save email image attachments to disk and return public URLs."""
import os
import uuid

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


def public_base() -> str:
    # Photo links are relative ("/uploads/<file>") by default, so they work from any
    # address the app is opened on (the frontend passes /uploads through to this backend).
    # UPLOAD_BASE can set an absolute origin if photos are ever served from elsewhere.
    return os.environ.get("UPLOAD_BASE", "").rstrip("/")


def save_image(filename: str, data: bytes, content_type: str = "") -> str:
    ext = os.path.splitext(filename or "")[1].lower()
    if not ext and content_type:
        ext = "." + content_type.split("/")[-1].split(";")[0]
    if not ext:
        ext = ".jpg"
    name = f"{uuid.uuid4().hex}{ext}"
    with open(os.path.join(UPLOAD_DIR, name), "wb") as f:
        f.write(data)
    return f"{public_base()}/uploads/{name}"
