from fastapi import APIRouter, HTTPException, Request, Depends
from ..db import admin_engine, one, execute
from ..security import verify_pw, hash_pw, make_token, require_auth

router = APIRouter()


def _normalize_email(raw: str) -> str:
    email = (raw or "").strip()
    if email and "@" not in email:
        email = f"{email}@etex.local"
    return email


@router.post("/login")
async def login(req: Request):
    body = await req.json()
    email = _normalize_email(body.get("email"))
    u = one(admin_engine, 'SELECT * FROM users WHERE email=:e AND status="active" LIMIT 1', {"e": email})
    if not u or not verify_pw(body.get("password") or "", u["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {
        "token": make_token(u),
        "user": {"id": u["id"], "name": u["name"], "email": u["email"], "role": u["role"]},
    }


@router.post("/verify-user")
async def verify_user(req: Request):
    body = await req.json()
    email = _normalize_email(body.get("email") or body.get("username"))
    if not email:
        raise HTTPException(status_code=400, detail="Please enter a username or email")
    u = one(admin_engine, 'SELECT id, name, email FROM users WHERE email=:e AND status="active" LIMIT 1', {"e": email})
    if not u:
        raise HTTPException(status_code=404, detail="Username not found or account is disabled")
    return {"ok": True, "name": u["name"], "email": u["email"]}


@router.post("/reset-password")
async def reset_password(req: Request):
    body = await req.json()
    email = _normalize_email(body.get("email") or body.get("username"))
    new_pw = body.get("password") or ""
    confirm_pw = body.get("confirmPassword")
    if not email:
        raise HTTPException(status_code=400, detail="Please enter a username or email")
    if len(new_pw) < 4:
        raise HTTPException(status_code=400, detail="Password must be at least 4 characters")
    if confirm_pw is not None and new_pw != confirm_pw:
        raise HTTPException(status_code=400, detail="Passwords do not match")
    u = one(admin_engine, 'SELECT id FROM users WHERE email=:e AND status="active" LIMIT 1', {"e": email})
    if not u:
        raise HTTPException(status_code=404, detail="Username not found or account is disabled")
    execute(admin_engine, "UPDATE users SET password_hash=:ph WHERE id=:id", {"ph": hash_pw(new_pw), "id": u["id"]})
    return {"ok": True, "message": "Password updated successfully"}


@router.get("/me")
def me(user=Depends(require_auth)):
    return {"user": user}
