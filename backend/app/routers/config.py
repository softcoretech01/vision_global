import os
import json
import ssl
import smtplib
from fastapi import APIRouter, Depends, Request
from ..db import admin_engine, q, one, execute
from ..security import require_auth, hash_pw
from ..integrations import gmail, imap_fetch
from ..integrations.notify import wa_template_info, wa_submit_template

router = APIRouter()


# ---------- Keywords (supplier-email intake) ----------
@router.get("/keywords")
def list_keywords(user=Depends(require_auth)):
    return {"rows": q(admin_engine, "SELECT * FROM keywords ORDER BY word")}


@router.post("/keywords")
async def add_keyword(req: Request, user=Depends(require_auth)):
    b = await req.json()
    word = (b.get("word") or "").strip()
    if word:
        try:
            execute(admin_engine, "INSERT INTO keywords (word) VALUES (:w)", {"w": word})
        except Exception:
            pass  # duplicate — ignore
    return {"ok": True}


@router.delete("/keywords/{kid}")
def delete_keyword(kid: int, user=Depends(require_auth)):
    execute(admin_engine, "DELETE FROM keywords WHERE id=:id", {"id": kid})
    return {"ok": True}


# ---------- Machine masters (Make / Model / Machine) ----------
# Reference lists used to recognize machines in supplier email/WhatsApp intake and
# to populate dropdowns. Makes carry a category; models and machines are name-only.
@router.get("/machine-makes")
def list_makes(user=Depends(require_auth)):
    return {"rows": q(admin_engine, "SELECT * FROM machine_makes ORDER BY name")}


@router.post("/machine-makes")
async def add_make(req: Request, user=Depends(require_auth)):
    b = await req.json()
    name = (b.get("name") or "").strip()
    if not name:
        return {"ok": False, "error": "Name required"}
    try:
        res = execute(admin_engine, "INSERT INTO machine_makes (name,category,active) VALUES (:n,:c,1)",
                      {"n": name, "c": (b.get("category") or "").strip() or None})
        return {"id": res["lastrowid"]}
    except Exception:
        return {"ok": False, "error": "That make already exists"}


@router.put("/machine-makes/{mid}")
async def update_make(mid: int, req: Request, user=Depends(require_auth)):
    b = await req.json()
    execute(admin_engine, "UPDATE machine_makes SET name=:n, category=:c, active=:a WHERE id=:id",
            {"n": (b.get("name") or "").strip(), "c": (b.get("category") or "").strip() or None,
             "a": 1 if b.get("active", True) else 0, "id": mid})
    return {"ok": True}


def _name_master(table):
    """CRUD endpoints for a simple name+active master (models, machines)."""
    def _list(user=Depends(require_auth)):
        return {"rows": q(admin_engine, f"SELECT * FROM {table} ORDER BY name")}

    async def _add(req: Request, user=Depends(require_auth)):
        b = await req.json()
        name = (b.get("name") or "").strip()
        if not name:
            return {"ok": False, "error": "Name required"}
        try:
            res = execute(admin_engine, f"INSERT INTO {table} (name,active) VALUES (:n,1)", {"n": name})
            return {"id": res["lastrowid"]}
        except Exception:
            return {"ok": False, "error": "That name already exists"}

    async def _update(mid: int, req: Request, user=Depends(require_auth)):
        b = await req.json()
        execute(admin_engine, f"UPDATE {table} SET name=:n, active=:a WHERE id=:id",
                {"n": (b.get("name") or "").strip(), "a": 1 if b.get("active", True) else 0, "id": mid})
        return {"ok": True}
    return _list, _add, _update


_models_list, _models_add, _models_update = _name_master("models")
router.get("/models")(_models_list)
router.post("/models")(_models_add)
router.put("/models/{mid}")(_models_update)

_machines_list, _machines_add, _machines_update = _name_master("machines")
router.get("/machines")(_machines_list)
router.post("/machines")(_machines_add)
router.put("/machines/{mid}")(_machines_update)


# ---------- Channels ----------
@router.get("/channels")
def list_channels(purpose: str = "", user=Depends(require_auth)):
    if purpose:
        rows = q(admin_engine, "SELECT * FROM channels WHERE purpose=:p ORDER BY id", {"p": purpose})
    else:
        rows = q(admin_engine, "SELECT * FROM channels ORDER BY purpose, id")
    return {"rows": rows}


@router.post("/channels")
async def create_channel(req: Request, user=Depends(require_auth)):
    b = await req.json()
    res = execute(admin_engine,
                  "INSERT INTO channels (purpose,type,label,address) VALUES (:purpose,:type,:label,:address)",
                  {"purpose": b.get("purpose"), "type": b.get("type"), "label": b.get("label"), "address": b.get("address")})
    return {"id": res["lastrowid"]}


@router.put("/channels/{cid}")
async def update_channel(cid: int, req: Request, user=Depends(require_auth)):
    b = await req.json()
    execute(admin_engine, "UPDATE channels SET label=:label, address=:address, active=:active WHERE id=:id",
            {"label": b.get("label"), "address": b.get("address"), "active": 1 if b.get("active") else 0, "id": cid})
    return {"ok": True}


@router.delete("/channels/{cid}")
def delete_channel(cid: int, user=Depends(require_auth)):
    execute(admin_engine, "DELETE FROM channels WHERE id=:id", {"id": cid})
    return {"ok": True}


# ---------- Templates ----------
@router.get("/templates")
def list_templates(refresh: int = 0, user=Depends(require_auth)):
    rows = q(admin_engine, "SELECT * FROM templates ORDER BY kind")
    default_lang = (os.environ.get("WA_TEMPLATE_LANG") or "en").strip()
    for t in rows:
        if t.get("channel") in ("whatsapp", "any") and (t.get("wa_template") or "").strip():
            lang = (t.get("wa_lang") or default_lang).strip()
            t["meta"] = wa_template_info(t["wa_template"].strip(), lang, fresh=bool(refresh))
    return {"rows": rows}


@router.post("/templates/{tid}/submit-meta")
async def submit_template_meta(tid: int, req: Request, user=Depends(require_auth)):
    tpl = one(admin_engine, "SELECT * FROM templates WHERE id=:id", {"id": tid})
    if not tpl:
        return {"ok": False, "error": "Template not found."}
    if tpl.get("channel") == "email":
        return {"ok": False, "error": "Email templates cannot be submitted to Meta WhatsApp."}
    try:
        b = await req.json()
    except Exception:
        b = {}
    name = (b.get("name") or tpl.get("wa_template") or tpl.get("kind") or "").strip()
    lang = (b.get("lang") or tpl.get("wa_lang") or os.environ.get("WA_TEMPLATE_LANG") or "en").strip()
    category = (b.get("category") or "UTILITY").strip().upper()
    res = wa_submit_template(name, tpl.get("body") or "", lang=lang, category=category)
    if res.get("ok"):
        execute(admin_engine,
                "UPDATE templates SET wa_template=:wt, wa_lang=:wl WHERE id=:id",
                {"wt": res["name"], "wl": res["language"], "id": tid})
    return res


@router.post("/templates")
async def create_template(req: Request, user=Depends(require_auth)):
    b = await req.json()
    res = execute(admin_engine,
                  """INSERT INTO templates (kind,channel,name,subject,body,active,wa_template,wa_lang)
                     VALUES (:kind,:channel,:name,:subject,:body,:active,:wt,:wl)""",
                  {"kind": b.get("kind"), "channel": b.get("channel") or "any", "name": b.get("name"),
                   "subject": b.get("subject"), "body": b.get("body"), "active": 1 if b.get("active", True) else 0,
                   "wt": (b.get("wa_template") or "").strip() or None, "wl": (b.get("wa_lang") or "").strip() or None})
    return {"id": res["lastrowid"]}


@router.put("/templates/{tid}")
async def update_template(tid: int, req: Request, user=Depends(require_auth)):
    b = await req.json()
    execute(admin_engine,
            """UPDATE templates SET name=:name, subject=:subject, body=:body, active=:active,
                      wa_template=:wt, wa_lang=:wl WHERE id=:id""",
            {"name": b.get("name"), "subject": b.get("subject"), "body": b.get("body"),
             "active": 1 if b.get("active") else 0, "id": tid,
             "wt": (b.get("wa_template") or "").strip() or None, "wl": (b.get("wa_lang") or "").strip() or None})
    return {"ok": True}


# ---------- Integrations status & tests ----------
@router.get("/integrations")
def integrations(user=Depends(require_auth)):
    smtp_on = bool(os.environ.get("SMTP_HOST"))
    imap_on = bool(os.environ.get("IMAP_USER") and os.environ.get("IMAP_PASS"))
    # App templates used on WhatsApp, each with what Meta says about its approved template.
    wa_tpls = q(admin_engine, """SELECT name, kind, wa_template, wa_lang FROM templates
                                 WHERE active=1 AND channel IN ('whatsapp','any') ORDER BY kind""")
    for t in wa_tpls:
        if t.get("wa_template"):
            t["meta"] = wa_template_info(t["wa_template"], (t.get("wa_lang") or os.environ.get("WA_TEMPLATE_LANG") or "en").strip())
    return {
        "email": {
            "configured": smtp_on or imap_on,
            "account": os.environ.get("SMTP_USER") or os.environ.get("IMAP_USER", ""),
            "smtp_host": os.environ.get("SMTP_HOST", ""),
            "smtp_port": os.environ.get("SMTP_PORT", ""),
            "imap_host": os.environ.get("IMAP_HOST", ""),
            "send_ready": smtp_on,
            "fetch_ready": imap_on,
            "from": os.environ.get("SMTP_FROM", "") or os.environ.get("SMTP_USER", ""),
            "auto_fetch": os.environ.get("FETCH_AUTO", "true").lower() in ("1", "true", "yes", "on"),
            "fetch_interval": int(os.environ.get("FETCH_INTERVAL_SECONDS", "180")),
        },
        "whatsapp": {
            "provider": os.environ.get("WA_PROVIDER", "meta"),
            "number": os.environ.get("WA_NUMBER", ""),
            "configured": bool(os.environ.get("WA_TOKEN") and os.environ.get("WA_PHONE_ID")),
            "send_ready": bool(os.environ.get("WA_TOKEN") and os.environ.get("WA_PHONE_ID")),
            "phone_id_set": bool(os.environ.get("WA_PHONE_ID")),
            "token_set": bool(os.environ.get("WA_TOKEN")),
            "verify_token": os.environ.get("WA_VERIFY_TOKEN", ""),
            "webhook_url": f"{os.environ.get('PUBLIC_BASE', 'http://localhost:8000').rstrip('/')}/api/whatsapp/webhook",
            "api_version": os.environ.get("WA_API_VERSION", "v21.0"),
            # App templates used on WhatsApp and the approved Meta template each falls back to.
            "templates": wa_tpls,
            "fallback_image": bool(os.environ.get("WA_FALLBACK_IMAGE")),
        },
    }


@router.post("/test-email")
def test_email(user=Depends(require_auth)):
    """Verify SMTP (send) and IMAP (fetch) logins — no email is sent."""
    host = os.environ.get("SMTP_HOST")
    smtp = {"ok": False, "detail": "No SMTP_HOST configured."}
    if host:
        port = int(os.environ.get("SMTP_PORT", 587))
        try:
            if port == 465:
                s = smtplib.SMTP_SSL(host, port, timeout=20, local_hostname="localhost", context=ssl.create_default_context())
            else:
                s = smtplib.SMTP(host, port, timeout=20, local_hostname="localhost")
                s.ehlo(); s.starttls(context=ssl.create_default_context()); s.ehlo()
            s.login(os.environ.get("SMTP_USER", ""), os.environ.get("SMTP_PASS", ""))
            s.quit()
            smtp = {"ok": True, "detail": f"SMTP login OK ({host})."}
        except smtplib.SMTPAuthenticationError:
            smtp = {"ok": False, "detail": "SMTP auth rejected. For Gmail use a 16-char App Password (2-Step Verification must be on)."}
        except Exception as e:
            smtp = {"ok": False, "detail": f"SMTP: {type(e).__name__}: {e}"}
    imap = imap_fetch.test_login()
    ok = smtp["ok"] and imap["ok"]
    return {"ok": ok, "detail": f"Send — {smtp['detail']}  |  Fetch — {imap['detail']}", "smtp": smtp, "imap": imap}


# ---------- Users ----------
@router.get("/users")
def list_users(user=Depends(require_auth)):
    return {"rows": q(admin_engine, "SELECT id,name,email,phone,role,status,created_at FROM users ORDER BY id")}


@router.post("/users")
async def create_user(req: Request, user=Depends(require_auth)):
    b = await req.json()
    res = execute(admin_engine,
                  "INSERT INTO users (name,email,phone,password_hash,role) VALUES (:name,:email,:phone,:ph,:role)",
                  {"name": b.get("name"), "email": b.get("email"), "phone": b.get("phone"),
                   "ph": hash_pw(b.get("password") or "changeme"), "role": b.get("role") or "operator"})
    return {"id": res["lastrowid"]}


@router.put("/users/{uid}")
async def update_user(uid: int, req: Request, user=Depends(require_auth)):
    b = await req.json()
    if b.get("password"):
        execute(admin_engine,
                "UPDATE users SET name=:name, phone=:phone, role=:role, status=:status, password_hash=:ph WHERE id=:id",
                {"name": b.get("name"), "phone": b.get("phone"), "role": b.get("role"),
                 "status": b.get("status"), "ph": hash_pw(b["password"]), "id": uid})
    else:
        execute(admin_engine,
                "UPDATE users SET name=:name, phone=:phone, role=:role, status=:status WHERE id=:id",
                {"name": b.get("name"), "phone": b.get("phone"), "role": b.get("role"),
                 "status": b.get("status"), "id": uid})
    return {"ok": True}


# ---------- Roles & Permissions ----------
PERMISSION_MODULES = [
    {"key": "dashboard", "label": "Dashboard"},
    {"key": "buyer_enquiry", "label": "Buyer Enquiry"},
    {"key": "supplier_proposal", "label": "Supplier Proposal"},
    {"key": "buyer_quotation", "label": "Buyer Quotation"},
    {"key": "users", "label": "Administration — Users"},
    {"key": "roles", "label": "Administration — Roles & Permissions"},
    {"key": "keywords", "label": "Administration — Keywords"},
    {"key": "masters", "label": "Administration — Masters (Make/Model/Machine)"},
    {"key": "channels", "label": "Administration — Channels"},
    {"key": "templates", "label": "Administration — Templates"},
    {"key": "integrations", "label": "Administration — Integrations"},
]


def _all_perms(v=True, c=True, e=True, d=True):
    return {m["key"]: {"view": v, "create": c, "edit": e, "delete": d} for m in PERMISSION_MODULES}


def _default_role_perms(slug: str):
    if slug == "super_admin":
        return _all_perms(True, True, True, True)
    if slug == "admin":
        p = _all_perms(True, True, True, False)
        p["roles"] = {"view": True, "create": False, "edit": False, "delete": False}
        p["integrations"] = {"view": True, "create": False, "edit": False, "delete": False}
        return p
    # operator
    p = _all_perms(False, False, False, False)
    for k in ("dashboard", "buyer_enquiry", "supplier_proposal", "buyer_quotation"):
        p[k] = {"view": True, "create": True, "edit": True, "delete": False}
    return p


def _ensure_roles_table():
    execute(admin_engine, """
        CREATE TABLE IF NOT EXISTS roles (
            id INT AUTO_INCREMENT PRIMARY KEY,
            slug VARCHAR(64) NOT NULL UNIQUE,
            name VARCHAR(100) NOT NULL,
            description VARCHAR(255) DEFAULT '',
            permissions TEXT NOT NULL,
            is_system TINYINT(1) DEFAULT 0,
            active TINYINT(1) DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    seeds = [
        ("super_admin", "Super Admin", "Full access to every module, user, role, and integration.", 1),
        ("admin", "Admin", "Manages operations, users, masters, keywords, channels, and templates.", 1),
        ("operator", "Operator", "Handles enquiries, supplier proposals, quotations, and buyer chats.", 1),
    ]
    for slug, name, desc, is_sys in seeds:
        exists = one(admin_engine, "SELECT id FROM roles WHERE slug=:s LIMIT 1", {"s": slug})
        if not exists:
            execute(admin_engine,
                    "INSERT INTO roles (slug,name,description,permissions,is_system,active) VALUES (:s,:n,:d,:p,:sys,1)",
                    {"s": slug, "n": name, "d": desc, "p": json.dumps(_default_role_perms(slug)), "sys": is_sys})


@router.get("/roles")
def list_roles(user=Depends(require_auth)):
    _ensure_roles_table()
    rows = q(admin_engine, "SELECT id,slug,name,description,permissions,is_system,active,created_at FROM roles ORDER BY id")
    counts = {r["role"]: r["c"] for r in q(admin_engine, "SELECT role, COUNT(*) c FROM users GROUP BY role")}
    for r in rows:
        try:
            r["permissions"] = json.loads(r["permissions"]) if isinstance(r["permissions"], str) else (r["permissions"] or {})
        except Exception:
            r["permissions"] = {}
        r["user_count"] = int(counts.get(r["slug"], 0))
    return {"rows": rows, "modules": PERMISSION_MODULES}


@router.post("/roles")
async def create_role(req: Request, user=Depends(require_auth)):
    _ensure_roles_table()
    b = await req.json()
    name = (b.get("name") or "").strip()
    slug = (b.get("slug") or name.lower().replace(" ", "_")).strip()
    slug = "".join(ch for ch in slug.lower() if ch.isalnum() or ch == "_")
    if not name or not slug:
        return {"ok": False, "error": "Role name is required"}
    perms = b.get("permissions") or _all_perms(False, False, False, False)
    try:
        res = execute(admin_engine,
                      "INSERT INTO roles (slug,name,description,permissions,is_system,active) VALUES (:s,:n,:d,:p,0,:a)",
                      {"s": slug, "n": name, "d": (b.get("description") or "").strip(),
                       "p": json.dumps(perms), "a": 1 if b.get("active", True) else 0})
        return {"ok": True, "id": res["lastrowid"]}
    except Exception:
        return {"ok": False, "error": "A role with that key already exists"}


@router.put("/roles/{rid}")
async def update_role(rid: int, req: Request, user=Depends(require_auth)):
    _ensure_roles_table()
    b = await req.json()
    perms = b.get("permissions") or {}
    execute(admin_engine,
            "UPDATE roles SET name=:n, description=:d, permissions=:p, active=:a WHERE id=:id",
            {"n": (b.get("name") or "").strip(), "d": (b.get("description") or "").strip(),
             "p": json.dumps(perms), "a": 1 if b.get("active", True) else 0, "id": rid})
    return {"ok": True}


@router.delete("/roles/{rid}")
def delete_role(rid: int, user=Depends(require_auth)):
    _ensure_roles_table()
    r = one(admin_engine, "SELECT is_system, slug FROM roles WHERE id=:id", {"id": rid})
    if not r:
        return {"ok": False, "error": "Role not found"}
    if r.get("is_system") or r.get("slug") == "super_admin":
        return {"ok": False, "error": "System roles cannot be deleted"}
    execute(admin_engine, "DELETE FROM roles WHERE id=:id", {"id": rid})
    return {"ok": True}
