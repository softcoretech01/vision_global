from fastapi import APIRouter, Depends
from ..db import prop_engine, q, one
from ..security import require_auth

router = APIRouter()


@router.get("")
def dashboard(user=Depends(require_auth)):
    enquiries = one(prop_engine, "SELECT COUNT(*) c FROM enquiries")["c"]
    proposals = one(prop_engine, "SELECT COUNT(*) c FROM proposal_items")["c"]
    quotations = one(prop_engine, "SELECT COUNT(*) c FROM quotations")["c"]

    chan = q(prop_engine, "SELECT channel, COUNT(*) c FROM enquiries GROUP BY channel")
    by_channel = {"whatsapp": 0, "email": 0}
    for r in chan:
        by_channel[r["channel"]] = r["c"]

    seg_rows = q(prop_engine, """
        SELECT LOWER(COALESCE(b.segment, '')) seg, COUNT(*) c
        FROM enquiries e LEFT JOIN buyers b ON b.id=e.buyer_id
        GROUP BY LOWER(COALESCE(b.segment, ''))
    """)
    deal_priority = {"hot": 0, "warm": 0}
    for r in seg_rows:
        s = r["seg"]
        if s in ("very_hot", "hot"):
            deal_priority["hot"] += r["c"]
        elif s in ("cold", "warm"):
            deal_priority["warm"] += r["c"]

    # Pipeline pill counts (live from enquiries, proposal_items, quotations)
    enq_new = one(prop_engine, "SELECT COUNT(*) c FROM enquiries WHERE LOWER(COALESCE(status,'new'))='new'")["c"]
    q_sent = one(prop_engine, "SELECT COUNT(*) c FROM quotations WHERE COALESCE(buyer_status,'sent')='sent' AND COALESCE(support_open,0)=0")["c"]
    q_interested = one(prop_engine, "SELECT COUNT(*) c FROM quotations WHERE buyer_status='interested'")["c"]
    q_photos_req = one(prop_engine, "SELECT COUNT(*) c FROM quotations WHERE buyer_status='photos_requested'")["c"]
    q_photos_sent = one(prop_engine, "SELECT COUNT(*) c FROM quotations WHERE buyer_status='photos_sent'")["c"]
    q_support = one(prop_engine, "SELECT COUNT(*) c FROM quotations WHERE COALESCE(support_open,0)=1")["c"]
    q_not_int = one(prop_engine, "SELECT COUNT(*) c FROM quotations WHERE buyer_status='not_interested'")["c"]
    p_active = one(prop_engine, "SELECT COUNT(*) c FROM proposal_items WHERE COALESCE(state,'active')='active'")["c"]
    p_sold = one(prop_engine, "SELECT COUNT(*) c FROM proposal_items WHERE state='sold'")["c"]
    p_hold = one(prop_engine, "SELECT COUNT(*) c FROM proposal_items WHERE state='hold'")["c"]

    pipeline = [
        {"key": "new", "label": "New Enq", "count": enq_new, "color": "#0284c7", "to": "/buyer-enquiry"},
        {"key": "p_active", "label": "Active Prop", "count": p_active, "color": "#0d9488", "to": "/supplier-proposal"},
        {"key": "p_hold", "label": "On Hold", "count": p_hold, "color": "#d97706", "to": "/supplier-proposal"},
        {"key": "p_sold", "label": "Sold", "count": p_sold, "color": "#059669", "to": "/supplier-proposal"},
        {"key": "q_sent", "label": "Awaiting", "count": q_sent, "color": "#64748b", "to": "/buyer-quotation"},
        {"key": "interested", "label": "Interested", "count": q_interested, "color": "#16a34a", "to": "/buyer-quotation?tab=potential"},
        {"key": "photos_req", "label": "Photos Req", "count": q_photos_req, "color": "#ca8a04", "to": "/buyer-quotation?tab=photos"},
        {"key": "photos_sent", "label": "Photos Sent", "count": q_photos_sent, "color": "#0891b2", "to": "/buyer-quotation?tab=photos"},
        {"key": "support", "label": "Need Support", "count": q_support, "color": "#dc2626", "to": "/buyer-quotation?tab=support"},
        {"key": "not_int", "label": "Not Int.", "count": q_not_int, "color": "#94a3b8", "to": "/buyer-quotation?tab=not_interested"},
    ]

    # Action queue on the right panel: Need Support first, then interested/pending quotes
    action_queue = q(prop_engine, """
        SELECT qt.id, qt.ref, qt.machine, qt.amount, qt.buyer_status, qt.support_open, qt.sent_at,
               b.name buyer_name, b.company buyer_company
        FROM quotations qt LEFT JOIN buyers b ON b.id=qt.buyer_id
        ORDER BY COALESCE(qt.support_open,0) DESC, (qt.buyer_status='interested') DESC, qt.sent_at DESC
        LIMIT 6
    """)

    recent = q(prop_engine, """
        SELECT e.id, e.ref, e.channel, e.machine, e.category, e.quantity, e.status,
               e.priority, b.segment segment, e.received_at,
               b.name buyer_name, b.company buyer_company, b.city buyer_city
        FROM enquiries e LEFT JOIN buyers b ON b.id=e.buyer_id
        ORDER BY e.received_at DESC LIMIT 25
    """)
    return {
        "enquiries": enquiries, "proposals": proposals, "quotations": quotations,
        "byChannel": by_channel, "dealPriority": deal_priority,
        "pipeline": pipeline, "actionQueue": action_queue, "recent": recent,
    }
