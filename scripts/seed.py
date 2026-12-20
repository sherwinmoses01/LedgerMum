"""
LedgerMum (Team Raptors) — Section 18 Dataset Seeding Script.

Usage:
  1. Place accounts.csv and transactions.csv inside ./data/
  2. Set env vars:
       SUPABASE_URL=https://vtlpvzjhegmfabmfacad.supabase.co
       SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
       DEMO_PASSWORD=<demo-login-password>
  3. Run:
       python scripts/seed.py
"""

import os
import re
import sys
from pathlib import Path
import pandas as pd
import requests

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"

SUPABASE_URL = os.environ.get("SUPABASE_URL") or os.environ.get("NEXT_PUBLIC_SUPABASE_URL")
SERVICE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
DEMO_PASSWORD = os.environ.get("DEMO_PASSWORD")

MERCHANT_RULES = [
    (r"\b(blinkit|zepto|instamart|dunzo)\b", "Quick Commerce"),
    (r"\b(aavin|veg vendor|vegetable|milk|dairy)\b", "Vegetables & Dairy"),
    (r"\b(sri murugan|supermarket|dmart|reliance|nilgiris|stores)\b", "Groceries"),
    (r"\b(uber|ola|rapido|metro|cmrl|mtc|bus|auto|cab)\b", "Transport"),
    (r"\b(petrol|diesel|hpcl|bpcl|iocl|shell|fuel)\b", "Fuel"),
    (r"\b(apollo|medplus|pharmacy|hospital|clinic|insurance)\b", "Medical"),
    (r"\b(rent|landlord)\b", "Rent"),
    (r"\b(emi|bajaj finserv|loan)\b", "EMI"),
    (r"\b(school fee|tuition|class)\b", "Education"),
    (r"\b(groww|sip|mutual fund)\b", "Investments"),
    (r"\b(atm|cash withdrawal)\b", "Cash Withdrawal"),
    (r"\b(salary|payroll)\b", "Salary"),
]


def categorise(merchant: str, narration: str, existing: str | None) -> str:
    if existing and existing.strip().lower() not in ("", "uncategorised", "uncategorized", "none"):
        return existing.strip()
    text = f"{merchant} {narration}".lower()
    for pattern, cat in MERCHANT_RULES:
        if re.search(pattern, text):
            return cat
    return "Other"


def admin_headers():
    return {
        "apikey": SERVICE_KEY,
        "Authorization": f"Bearer {SERVICE_KEY}",
        "Content-Type": "application/json",
    }


def ensure_demo_user(email: str, name: str) -> str:
    res = requests.post(
        f"{SUPABASE_URL}/auth/v1/admin/users",
        headers=admin_headers(),
        json={
            "email": email,
            "password": DEMO_PASSWORD,
            "email_confirm": True,
            "user_metadata": {"full_name": name},
        },
        timeout=20,
    )
    if res.status_code in (200, 201):
        return res.json()["id"]

    # Look up existing user
    list_res = requests.get(f"{SUPABASE_URL}/auth/v1/admin/users", headers=admin_headers(), timeout=20)
    list_res.raise_for_status()
    for u in list_res.json().get("users", []):
        if u.get("email", "").lower() == email.lower():
            return u["id"]
    raise RuntimeError(f"Could not create or find demo user {email}: {res.text}")


def main():
    if not SUPABASE_URL or not SERVICE_KEY or not DEMO_PASSWORD:
        print("Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or DEMO_PASSWORD in environment.", file=sys.stderr)
        sys.exit(1)

    acc_path = DATA_DIR / "accounts.csv"
    txn_path = DATA_DIR / "transactions.csv"
    if not acc_path.exists() or not txn_path.exists():
        print(f"Expected {acc_path} and {txn_path}. Place CSVs in data/ and re-run.", file=sys.stderr)
        sys.exit(1)

    accounts_df = pd.read_csv(acc_path)
    txns_df = pd.read_csv(txn_path).drop_duplicates()

    for _, row in accounts_df.iterrows():
        acct_code = str(row.get("account_id", row.get("id", "A2"))).strip()
        persona_name = str(row.get("name", f"Demo {acct_code}")).strip()
        email = f"{acct_code.lower()}@demo.ledgermum.app"
        user_id = ensure_demo_user(email, persona_name)
        print(f"Seeded user {email} ({user_id})")

        # Upsert profile with demo_as_of = 2025-11-02
        requests.post(
            f"{SUPABASE_URL}/rest/v1/profiles",
            headers={**admin_headers(), "Prefer": "resolution=merge-duplicates"},
            json={
                "id": user_id,
                "name": "Anitha" if acct_code == "A2" else persona_name,
                "city": "Chennai",
                "language": "en",
                "is_demo": True,
                "demo_as_of": "2025-11-02",
                "onboarded": True,
            },
            timeout=20,
        ).raise_for_status()

        # Load transactions for this account with +05:30 IST offset
        subset = txns_df[txns_df["account_id"].astype(str) == acct_code]
        batch = []
        for _, t in subset.iterrows():
            dt = str(t.get("datetime", t.get("date", ""))).strip()
            if dt and "+" not in dt and "Z" not in dt:
                dt = f"{dt.replace(' ', 'T')}+05:30"
            merchant = str(t.get("merchant", "") or "")
            narration = str(t.get("narration", "") or "")
            cat = categorise(merchant, narration, str(t.get("category", "") or ""))
            batch.append({
                "user_id": user_id,
                "external_id": str(t.get("txn_id", "")),
                "occurred_at": dt,
                "amount": abs(float(t.get("amount", 0))),
                "direction": str(t.get("direction", "debit")).lower(),
                "mode": str(t.get("mode", "UPI")),
                "merchant": merchant,
                "category": cat,
                "narration": narration,
                "balance_after": float(t["balance_after"]) if pd.notna(t.get("balance_after")) else None,
                "source": "import",
            })

        for i in range(0, len(batch), 250):
            chunk = batch[i : i + 250]
            requests.post(
                f"{SUPABASE_URL}/rest/v1/transactions?on_conflict=user_id,external_id",
                headers={**admin_headers(), "Prefer": "resolution=merge-duplicates"},
                json=chunk,
                timeout=30,
            ).raise_for_status()
        print(f"  -> Loaded {len(batch)} transactions for {acct_code}")

        if acct_code == "A2":
            requests.post(
                f"{SUPABASE_URL}/rest/v1/income_sources",
                headers=admin_headers(),
                json={"user_id": user_id, "label": "Monthly Salary", "amount": 58000, "credit_day": 1, "is_variable": False},
                timeout=15,
            )
            requests.post(
                f"{SUPABASE_URL}/rest/v1/allowances",
                headers={**admin_headers(), "Prefer": "resolution=merge-duplicates"},
                json={"user_id": user_id, "monthly_amount": 3000, "protected": True},
                timeout=15,
            )
            requests.post(
                f"{SUPABASE_URL}/rest/v1/medical_items",
                headers=admin_headers(),
                json={"user_id": user_id, "kind": "insurance", "for_whom": "Family buffer", "amount": 10000, "frequency": "yearly"},
                timeout=15,
            )
            requests.post(
                f"{SUPABASE_URL}/rest/v1/recurring_bills",
                headers=admin_headers(),
                json=[
                    {"user_id": user_id, "label": "House Rent", "category": "Rent", "amount": 14000, "is_estimate": False, "frequency": "monthly", "due_day": 3, "source": "detected"},
                    {"user_id": user_id, "label": "Bajaj Finserv EMI", "category": "EMI", "amount": 4200, "is_estimate": False, "frequency": "monthly", "due_day": 5, "source": "detected"},
                    {"user_id": user_id, "label": "Tuition Centre", "category": "Education", "amount": 3600, "is_estimate": False, "frequency": "monthly", "due_day": 6, "source": "detected"},
                    {"user_id": user_id, "label": "Groww SIP", "category": "Investments", "amount": 1000, "is_estimate": False, "frequency": "monthly", "due_day": 7, "source": "detected"},
                    {"user_id": user_id, "label": "School Fees", "category": "Education", "amount": 18115.11, "is_estimate": True, "frequency": "custom", "due_day": 8, "due_months": [3, 6, 11], "source": "detected"},
                ],
                timeout=15,
            )
            print("  -> Loaded A2 onboarding profile, income, bills, allowance, medical buffer.")

    print("Done seeding LedgerMum!")


if __name__ == "__main__":
    main()
