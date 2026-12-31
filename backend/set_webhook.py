"""Point Meta's WhatsApp webhook at a new public URL (e.g. after a cloudflared restart).

Usage:  .venv\\Scripts\\python.exe set_webhook.py https://<name>.trycloudflare.com

Saves the URL as PUBLIC_BASE in .env and registers <url>/api/whatsapp/webhook with Meta.
The backend and the tunnel must both be running: Meta calls the URL to verify it.
"""
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

from dotenv import load_dotenv

ENV_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")


def save_public_base(url: str) -> None:
    with open(ENV_PATH, "rb") as f:
        text = f.read().decode("utf-8")
    nl = "\r\n" if "\r\n" in text else "\n"
    if re.search(r"(?m)^PUBLIC_BASE=.*$", text):
        text = re.sub(r"(?m)^PUBLIC_BASE=.*?(?=\r?$)", f"PUBLIC_BASE={url}", text)
    else:
        text = text.rstrip("\r\n") + f"{nl}PUBLIC_BASE={url}{nl}"
    with open(ENV_PATH, "wb") as f:
        f.write(text.encode("utf-8"))


def register(url: str) -> dict:
    load_dotenv(ENV_PATH, override=True)
    version = os.environ.get("WA_API_VERSION", "v21.0")
    data = urllib.parse.urlencode({
        "override_callback_uri": f"{url}/api/whatsapp/webhook",
        "verify_token": os.environ["WA_VERIFY_TOKEN"],
        "access_token": os.environ["WA_TOKEN"],
    }).encode()
    req = urllib.request.Request(
        f"https://graph.facebook.com/{version}/{os.environ['WA_WABA_ID']}/subscribed_apps", data=data)
    try:
        return json.load(urllib.request.urlopen(req, timeout=30))
    except urllib.error.HTTPError as e:
        return json.load(e)


if __name__ == "__main__":
    if len(sys.argv) != 2 or not sys.argv[1].startswith("https://"):
        sys.exit("Usage: python set_webhook.py https://<name>.trycloudflare.com")
    url = sys.argv[1].rstrip("/")
    save_public_base(url)
    result = register(url)
    if result.get("success"):
        print(f"Webhook set: {url}/api/whatsapp/webhook")
    else:
        sys.exit(f"Meta refused the webhook: {result.get('error', result)}")
