"""Fill the local dev GlitchTip with realistic data (errors, transactions, logs,
releases, monitors, alerts) so every screen of GlitchTip Studio has something
to show. Usage: python seed.py  (needs `pip install sentry-sdk`)."""

import json
import random
import time
import urllib.request

import sentry_sdk
from sentry_sdk import logger as slog

BASE = "http://localhost:8010"
TOKEN = "d" * 64
ORG = "org"


def api(method, path, body=None):
    req = urllib.request.Request(
        BASE + path,
        method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        print(method, path, e.code, e.read()[:300])
        return None


def ensure_project(slug, platform):
    p = api("GET", f"/api/0/projects/{ORG}/{slug}/")
    if not p:
        p = api("POST", f"/api/0/teams/{ORG}/team/projects/", {"name": slug, "platform": platform})
    keys = api("GET", f"/api/0/projects/{ORG}/{slug}/keys/")
    return keys[0]["dsn"]["public"]


class PaymentDeclined(Exception):
    pass


class InventoryError(Exception):
    pass


def charge(order_id, amount):
    card = {"brand": "visa", "last4": "4242"}
    if amount > 900:
        raise PaymentDeclined(f"Card declined for order {order_id}: insufficient_funds")
    return card


def reserve(sku):
    stock = {"SKU-1": 3, "SKU-2": 0}
    if stock.get(sku, 0) <= 0:
        raise InventoryError(f"Out of stock: {sku}")


def parse_price(raw):
    return float(raw)


def lookup(user):
    return user["profile"]["address"]["city"]


def errors_for(dsn, release, env):
    sentry_sdk.init(
        dsn=dsn,
        release=release,
        environment=env,
        server_name="demo-host",
        traces_sample_rate=1.0,
        enable_logs=True,
        send_default_pii=True,
    )
    users = [
        {"id": str(i), "email": f"user{i}@example.com", "username": f"user{i}"} for i in range(1, 8)
    ]
    for i in range(random.randint(25, 40)):
        u = random.choice(users)
        sentry_sdk.set_user(u)
        sentry_sdk.set_tag("customer_tier", random.choice(["free", "pro", "enterprise"]))
        sentry_sdk.set_tag("region", random.choice(["sa-east-1", "us-east-1", "eu-west-1"]))
        sentry_sdk.add_breadcrumb(category="http", message="GET /api/cart", level="info")
        sentry_sdk.add_breadcrumb(category="db", message="SELECT * FROM orders WHERE id=%s", level="info")
        sentry_sdk.add_breadcrumb(category="auth", message=f"user {u['id']} authenticated", level="debug")
        try:
            kind = random.choices([0, 1, 2, 3, 4], weights=[5, 3, 2, 2, 1])[0]
            if kind == 0:
                charge(1000 + i, random.choice([950, 1200]))
            elif kind == 1:
                reserve("SKU-2")
            elif kind == 2:
                parse_price("R$ 12,90")
            elif kind == 3:
                lookup({"profile": {}})
            else:
                1 / 0
        except Exception:
            sentry_sdk.capture_exception()
        if random.random() < 0.2:
            sentry_sdk.capture_message("Slow checkout detected", level="warning")

        # transactions + spans (with an N+1 pattern)
        with sentry_sdk.start_transaction(op="http.server", name=random.choice(
                ["GET /api/orders", "POST /api/checkout", "GET /api/products/{id}"])):
            with sentry_sdk.start_span(op="db", name="SELECT * FROM orders WHERE user_id = %s"):
                time.sleep(random.uniform(0.002, 0.02))
            for _ in range(random.randint(1, 6)):
                with sentry_sdk.start_span(op="db", name="SELECT * FROM items WHERE order_id = %s"):
                    time.sleep(0.002)
            with sentry_sdk.start_span(op="http.client", name="POST https://payments.example.com/charge"):
                time.sleep(random.uniform(0.01, 0.06))

        slog.info("Order {order_id} processed", order_id=1000 + i)
        if random.random() < 0.3:
            slog.warning("Retrying payment gateway call attempt={attempt}", attempt=random.randint(1, 3))
        if random.random() < 0.15:
            slog.error("Webhook delivery failed for {url}", url="https://hooks.example.com/orders")
    sentry_sdk.flush(5)


def main():
    targets = {
        "project": ("python", ["1.4.0", "1.5.0"]),
        "checkout-api": ("python", ["2.0.1", "2.1.0"]),
        "storefront": ("javascript-react", ["web@3.2.0"]),
    }
    for slug, (platform, releases) in targets.items():
        dsn = ensure_project(slug, platform)
        for rel in releases:
            for env in ["production", "staging"]:
                print("sending", slug, rel, env)
                errors_for(dsn, rel, env)

    rel = api("GET", f"/api/0/organizations/{ORG}/releases/")
    if rel:
        v = rel[0]["version"]
        api("POST", f"/api/0/organizations/{ORG}/releases/{v}/deploys/",
            {"environment": "production", "name": "deploy #42"})

    if not api("GET", f"/api/0/organizations/{ORG}/monitors/"):
        api("POST", f"/api/0/organizations/{ORG}/monitors/", {
            "name": "example.com", "monitorType": "GET", "url": "https://example.com/",
            "interval": 60, "timeout": 20, "expectedStatus": 200, "expectedBody": "", "project": None,
        })
        api("POST", f"/api/0/organizations/{ORG}/monitors/", {
            "name": "Broken endpoint", "monitorType": "GET", "url": "https://example.com/health",
            "interval": 60, "timeout": 20, "expectedStatus": 201, "expectedBody": "", "project": None,
        })
    if not api("GET", f"/api/0/projects/{ORG}/checkout-api/alerts/"):
        api("POST", f"/api/0/projects/{ORG}/checkout-api/alerts/", {
            "name": "Spike", "timespanMinutes": 10, "quantity": 5, "uptime": False,
            "alertRecipients": [{"recipientType": "email", "url": ""}],
        })
    issues = api("GET", f"/api/0/organizations/{ORG}/issues/?limit=1")
    if issues:
        api("POST", f"/api/0/issues/{issues[0]['id']}/comments/",
            {"data": {"text": "Looks related to the new payment provider. Investigating."}})


if __name__ == "__main__":
    main()
