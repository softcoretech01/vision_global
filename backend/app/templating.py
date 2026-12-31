"""Load message templates from Etex_admin and render {{placeholder}} values."""
import html
import re
from datetime import datetime
from .db import admin_engine, one, q

# Our letterhead, laid out at the top of quotation emails like the printed one
# (WhatsApp templates carry the same details as text).
COMPANY = {
    "name": "SHARANYA TEXMACH",
    "tagline": "Used Imported Textile Machinery",
    "address": ["No 12B, 1st Floor, Ranagasamy Naidu Street,",
                "Opp: Coimbatore Stock Exchange, Above Bank of Baroda,",
                "Trichy Road, Coimbatore - 641 005, India"],
    "contact": ["Ph: +91-422-2311849 / 2323618 / 2316839",
                "Mobile: +91-98430-15849 / 93604 15849",
                "Email: sharanya@etexusa.com"],
}

# Machine details listed in an offer, in order: (label, proposal row column).
# Labels match the Supplier Proposal details page.
MACHINE_FIELDS = [("Machine Name", "machine_name"), ("Model", "model"), ("Quantity", "quantity"),
                  ("Year", "year"), ("Width", "width"), ("Mode", "mode"), ("Machine Color", "machine_color"),
                  ("Price Term", "price_term"), ("Accessories", "accessories")]
# Where {{machine_list}} sits in a rendered quotation email, so the HTML version can put a table there.
MACHINE_LIST_MARK = "[[machine_list]]"


def get_template(kind: str, channel: str = None):
    """Pick the active template for this kind, preferring an exact channel match,
    then an 'any' template, then whatever exists."""
    rows = q(admin_engine, "SELECT * FROM templates WHERE kind=:k AND active=1 ORDER BY id", {"k": kind})
    if not rows:
        return None
    if channel:
        for r in rows:
            if (r.get("channel") or "").lower() == channel.lower():
                return r
        for r in rows:
            if (r.get("channel") or "").lower() == "any":
                return r
    return rows[0]


def render(text: str, mapping: dict) -> str:
    out = text or ""
    for k, v in mapping.items():
        out = out.replace("{{" + k + "}}", "" if v is None else str(v))
    return out


def inr(amount) -> str:
    """₹ with Indian digit grouping: 287500 -> ₹2,87,500."""
    n = int(round(float(amount or 0)))
    digits, sign = str(abs(n)), "-" if n < 0 else ""
    if len(digits) > 3:
        head, tail = digits[:-3], digits[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        digits = ",".join(groups) + "," + tail
    return f"₹{sign}{digits}"


def offer_details(item: dict) -> str:
    """The machine lines of an offer, from the supplier proposal row — e.g.
    "1x Muller MBJ3, yoc 1995, width 190 cm" followed by its accessories."""
    item = item or {}
    model = (item.get("model") or item.get("machine") or "").strip()
    qty = str(item.get("quantity") or "").strip()
    parts = [f"{qty}x {model}" if qty and model else model]
    if item.get("year"):
        parts.append(f"yoc {item['year']}")
    if item.get("width"):
        parts.append(f"width {item['width']}")
    if item.get("mode"):
        parts.append(str(item["mode"]))
    if item.get("machine_color"):
        parts.append(f"{item['machine_color']} color")
    lines = [", ".join(x for x in parts if x)]
    acc = (item.get("accessories") or "").strip()
    if acc:
        lines.append(acc)
    return "\n".join(x for x in lines if x)[:700]


def machine_rows(item: dict) -> list:
    """[(label, value)] for the row's filled-in machine details."""
    item = item or {}
    model = str(item.get("model") or item.get("machine") or "").strip()
    rows = []
    for label, col in MACHINE_FIELDS:
        value = model if col == "model" else str(item.get(col) or "").strip()
        if col == "machine_name" and value.lower() == model.lower():
            continue           # same as the model — don't list it twice
        if value:
            rows.append((label, value))
    return rows


def machine_list(item: dict) -> str:
    """Machine details as a bulleted list, one per line ({{machine_list}})."""
    return "\n".join(f"• {label}: {value}" for label, value in machine_rows(item))[:900]


def _bold_to_plain(text: str) -> str:
    return re.sub(r"\*([^*\n]+)\*", r"\1", text)


def _to_html(text: str) -> str:
    """Template text -> HTML: escaped, *bold* as <b>, line breaks kept."""
    return re.sub(r"\*([^*\n]+)\*", r"<b>\1</b>", html.escape(text)).replace("\n", "<br>")


def quotation_email(text: str, item: dict) -> tuple:
    """(plain, html) quotation email: the letterhead on top, then the rendered template
    `text`, where MACHINE_LIST_MARK becomes the machine details (a list / a table)."""
    c = COMPANY
    plain = "\n".join([c["name"], c["tagline"], *c["address"], *c["contact"]]) + "\n\n" + \
        _bold_to_plain(text.replace(MACHINE_LIST_MARK, machine_list(item)))
    serif = "font-family:'Times New Roman',Georgia,serif;color:#1f2d3d"
    head = (
        "<table width='100%' cellpadding='0' cellspacing='0' style='border-bottom:2px solid #1f2d3d;margin-bottom:16px'><tr>"
        f"<td valign='top' style='padding:0 16px 10px 0;{serif}'>"
        f"<div style='font-size:26px;font-weight:bold;letter-spacing:1px'>{html.escape(c['name'])}</div>"
        f"<div style='font-size:12px;letter-spacing:1px;margin-top:10px'>{html.escape(c['tagline'].upper())}</div></td>"
        f"<td valign='top' style='padding-bottom:10px;font-size:12px;line-height:1.5;{serif}'>"
        f"{'<br>'.join(html.escape(x) for x in c['address'] + c['contact'])}</td></tr></table>")
    cell = "border:1px solid #cfd8dc;padding:6px 10px"
    table = ("<table cellpadding='0' cellspacing='0' style='border-collapse:collapse;margin:4px 0'>" + "".join(
        f"<tr><td style='{cell};background:#f4f7f9;font-weight:bold;white-space:nowrap'>{html.escape(label)}</td>"
        f"<td style='{cell}'>{_to_html(value)}</td></tr>" for label, value in machine_rows(item)) + "</table>")
    body = re.sub(r"(<br>)?" + re.escape(MACHINE_LIST_MARK) + r"(<br>)?", table, _to_html(text))
    return plain, (f"<div style='font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#1f2d3d;max-width:680px'>"
                   f"{head}{body}</div>")


def quotation_mapping(item: dict, buyer: dict, amount, qty: int, quote_no=None, when=None) -> dict:
    """Placeholder values for buyer quotation templates (WhatsApp / email / view)."""
    item, buyer = item or {}, buyer or {}
    unit = inr(amount)
    return {
        "buyer": buyer.get("name") or "",
        "company": buyer.get("company") or buyer.get("name") or "",
        "city": buyer.get("city") or "",
        "machine": item.get("machine") or "",
        "model": item.get("model") or item.get("machine") or "",
        "pro_no": item.get("pro_no") or "",
        "details": offer_details(item),
        "machine_list": machine_list(item),
        "qty": qty,
        "price": unit, "amount": unit,
        "total": inr(float(amount or 0) * (qty or 1)),
        "quotation_no": quote_no or "",
        "date": (when or datetime.now()).strftime("%d/%m/%Y"),
        "supplier": "",
    }
