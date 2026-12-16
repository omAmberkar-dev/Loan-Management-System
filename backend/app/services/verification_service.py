"""Verification of a PAN, GSTIN, Aadhaar, Udyam or bank account number through FS TPI, as LAS does it
(server/services/identity-verification.mjs).

  request  POST <the check's URL> { "pan" | "gstin" | "aadhaar" | "udyam_number" | "account_number": "<number>" }
  answer   PAN / GSTIN / AADHAAR: { verified, data: { name, mobile, email, address, city, state, pincode, pan_number, ... } }
           UDYAM / BANK:         { verified, found, records: [...] }, a record being another person's business, so it
                                 never leaves the server: the screen gets { verified, message } only.

The comparisons of a bank account (IFSC, holder name, PAN) and of a Udyam registration (PAN) are made here, never in the
browser. The check fails closed: no answer, a 5xx or an unusable answer is a 502.
"""

import re
from collections.abc import Callable
from datetime import date

from app.integrations.tpi import client
from app.utils.errors import BadRequestError, UpstreamUnavailableError

CHECKS = {
    "PAN": ("PAN", "pan", lambda v: v.strip().upper(), r"[A-Z]{5}[0-9]{4}[A-Z]", "Enter a valid PAN, e.g. ABCDE1234F"),
    "GSTIN": ("GSTIN", "gstin", lambda v: v.strip().upper(), r"[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]", "Enter a valid 15-character GSTIN"),
    "AADHAAR": ("Aadhaar number", "aadhaar", lambda v: re.sub(r"\s", "", v), r"[2-9]\d{11}", "Enter a valid 12-digit Aadhaar number"),
    "UDYAM": ("Udyam registration number", "udyam_number", lambda v: re.sub(r"\s", "", v).upper(), r"UDYAM-[A-Z]{2}-\d{2}-\d{7}", "Enter a valid Udyam registration number, e.g. UDYAM-MH-12-1234567"),
    "BANK": ("bank account number", "account_number", lambda v: re.sub(r"\D", "", v), r"\d{6,17}", "Enter a valid 6–17 digit account number"),
}
# What each check may hand the browser: only what the form uses (a record's mobile, email and the like stay on the server).
FORM_FILL = {
    "GSTIN": {"name", "address", "city", "state", "pincode", "pan", "gstin"},
    "PAN": {"pan"},
    "AADHAAR": set(),
}
# Shown masked, never as they are: the name registered with a PAN and the address of an Aadhaar record.
HIDDEN = {"PAN": ["name"], "AADHAAR": ["address"]}
RECORD_CHECKS = {
    "UDYAM": ("udyam_number", "registration_status", "Udyam registration", "No record was found for this Udyam registration number."),
    "BANK": ("account_number", "account_status", "bank account", "No record was found for this bank account."),
}
BIRTH_MISMATCH = "The date of birth does not match the Aadhaar record"


def _iso_date(value: object) -> str:
    """A date as YYYY-MM-DD, from that form or DD-MM-YYYY / DD/MM/YYYY (how an Aadhaar record may give it); "" otherwise."""
    text = _text(value)
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", text) or re.fullmatch(r"(\d{2})[-/](\d{2})[-/](\d{4})", text)
    if not m:
        return ""
    y, mo, d = m.groups() if len(m.group(1)) == 4 else (m.group(3), m.group(2), m.group(1))
    try:
        return date(int(y), int(mo), int(d)).isoformat()
    except ValueError:
        return ""


def _name_key(value: object) -> str:
    return re.sub(r"[^A-Z0-9]", "", _text(value).upper())


def _pan_of_verified_gstin(pan: str, gstin_name: str) -> dict:
    """Whether the PAN inside a verified GSTIN is itself on the PAN records, and its holder's name agrees with the GSTIN's. Reported on its
    own (panVerified, panMessage): it is never a GSTIN error. Needs the PAN check to be set up."""
    if "PAN" not in services():
        return {"panVerified": False, "panMessage": ""}
    answer = client.call("PAN", {"pan": pan})
    body = answer[1] if answer else None
    if not answer or answer[0] >= 500 or not isinstance(body, dict) or not isinstance(body.get("verified"), bool):
        return {"panVerified": False, "panMessage": "PAN verification is unavailable right now."}
    if not body["verified"] or not isinstance(body.get("data"), dict):
        return {"panVerified": False, "panMessage": f"PAN {pan} (from the GSTIN) was not found in the PAN records."}
    pan_name = _name_key(body["data"].get("name"))
    if pan_name and _name_key(gstin_name) and pan_name != _name_key(gstin_name):
        return {"panVerified": False, "panMessage": "The name on this PAN's record does not match the name registered for the GSTIN."}
    return {"panVerified": True, "panMessage": ""}


NAME_SHORT = {"PVT": "PRIVATE", "LTD": "LIMITED"}
NAME_FILLER = {"PRIVATE", "LIMITED", "LLP", "AND", "THE", "OF", "CO", "COMPANY", "INC"}


def _text(value: object) -> str:
    return str(value if value is not None else "").strip()


def mask(value: str) -> str:
    """Each word's first character, the rest as asterisks: the shape of the value and nothing else."""
    return re.sub(r"[A-Za-z0-9]+", lambda m: m.group(0)[0] + "*" * (len(m.group(0)) - 1), _text(value))


def services() -> list[str]:
    """The checks that are set up now (their URL is configured)."""
    return client.available()


def _name_words(value: str) -> list[str]:
    s = re.sub(r"\bM\s*/\s*S\b\.?", " ", _text(value).upper())
    return [NAME_SHORT.get(w, w) for w in re.sub(r"[^A-Z0-9]+", " ", s).split() if w]


def names_agree(a: str, b: str) -> bool:
    """The same holder's name: equal, or one inside the other (whole words, in order), or at least half the significant words shared."""
    x, y = _name_words(a), _name_words(b)
    if not x or not y:
        return False
    xs, ys = f" {' '.join(x)} ", f" {' '.join(y)} "
    if xs in ys or ys in xs:
        return True
    sx, sy = {w for w in x if w not in NAME_FILLER}, {w for w in y if w not in NAME_FILLER}
    shared = len(sx & sy)
    return shared > 0 and shared * 2 >= max(len(sx), len(sy))


def verify(check: str, value: str, context: dict | None = None) -> dict:
    key = _text(check).upper()
    if key not in CHECKS:
        raise BadRequestError(f'Unknown verification "{_text(check)}": use PAN, GSTIN, AADHAAR, UDYAM or BANK.')
    label, field, normalize, pattern, invalid = CHECKS[key]
    number = normalize(_text(value))
    if not re.fullmatch(pattern, number):
        raise BadRequestError(f"{invalid} before verifying.")
    if key not in services():
        raise UpstreamUnavailableError(f"The {label} check is not set up on this server.")
    answer = client.call(key, {field: number})
    if key in RECORD_CHECKS:
        return _record_result(key, label, number, normalize, answer, context or {})
    return _identity_result(key, label, number, answer, context or {})


def _identity_result(key: str, label: str, number: str, answer: tuple | None, context: dict) -> dict:
    body = answer[1] if answer else None
    if not answer or answer[0] >= 500 or not isinstance(body, dict) or not isinstance(body.get("verified"), bool):
        raise UpstreamUnavailableError(f"The {label} could not be verified right now: the verification service did not answer. Try again shortly.")
    data = body.get("data")
    if not body["verified"] or not isinstance(data, dict):
        return {"type": key, "number": number, "verified": False, "message": _text(body.get("message")) or f"No active record found for this {label}."}
    fill = {
        k: _text(v)
        for k, v in {
            "name": (data.get("trade_name") if key == "GSTIN" else None) or data.get("name"), "mobile": data.get("mobile"), "email": data.get("email"), "address": data.get("address"),
            "city": data.get("city"), "state": data.get("state"), "pincode": data.get("pincode"),
            "pan": number if key == "PAN" else data.get("pan_number"),
            "gstin": number if key == "GSTIN" else data.get("gstin_number"),
            "entityType": data.get("entity_type") or data.get("constitution"),
        }.items()
        if _text(v)
    }
    # The PAN written inside a GSTIN (characters 3–12) is the holder's PAN by how GSTINs are issued: it is the one trusted, since a
    # record's own copy can disagree with the GSTIN itself (the Customer Portal does the same).
    if key == "GSTIN":
        fill["pan"] = number[2:12]
    hidden = [k for k in HIDDEN.get(key, []) if fill.get(k)]
    result = {
        "type": key, "number": number, "verified": True, "message": f"{label} verified.",
        "fill": {k: v for k, v in fill.items() if k in FORM_FILL[key]}, "hidden": hidden,
        "masked": {k: mask(fill[k]) for k in hidden},
    }
    if key == "GSTIN":
        result.update(_pan_of_verified_gstin(fill["pan"], _text(data.get("trade_name") or data.get("name"))))
    if key == "AADHAAR" and context.get("dateOfBirth") and _iso_date(data.get("birth_date")):
        if _iso_date(context["dateOfBirth"]) != _iso_date(data.get("birth_date")):
            return {"type": key, "number": number, "verified": False, "message": BIRTH_MISMATCH}
    return result


def _record_result(key: str, label: str, number: str, normalize: Callable, answer: tuple | None, given: dict) -> dict:
    number_field, status_field, noun, none = RECORD_CHECKS[key]
    body = answer[1] if answer else None
    if answer and 400 <= answer[0] < 500 and isinstance(body, dict) and (body.get("error") or body.get("message")):
        raise BadRequestError(f"The {label} could not be verified: {_text(body.get('error') or body.get('message'))}")
    if not answer or answer[0] >= 400 or not isinstance(body, dict) or not isinstance(body.get("verified"), bool):
        raise UpstreamUnavailableError(f"The {label} could not be verified right now: the verification service did not answer. Try again shortly.")

    def no(message: str) -> dict:
        return {"type": key, "number": number, "verified": False, "message": message}

    records = body.get("records") if body["verified"] and body.get("found") is not False else None
    record = next((r for r in records if isinstance(r, dict) and normalize(_text(r.get(number_field))) == number), None) if isinstance(records, list) else None
    if not record:
        return no(none)
    if _text(record.get(status_field)).upper() != "ACTIVE":
        return no(f"This {noun} is not active.")
    pan = lambda v: _text(v).upper()  # noqa: E731
    ifsc = lambda v: re.sub(r"\s", "", _text(v)).upper()  # noqa: E731
    if key == "UDYAM":
        if pan(given.get("pan")) and pan(record.get("pan")) and pan(given.get("pan")) != pan(record.get("pan")):
            return no("The PAN on this Udyam registration does not match the customer's PAN.")
    else:
        if given.get("lookup") and not ifsc(given.get("ifsc")) and not _text(given.get("accountHolderName")):
            # A lookup of an account by its number alone: only an account held under the customer's own PAN may fill the form.
            if not pan(given.get("pan")) or pan(given.get("pan")) != pan(record.get("holder_pan")):
                return no("This account could not be matched to the customer's PAN, so its details cannot be filled in. Enter the IFSC code and the account holder name, then verify the account.")
            fill = {k: _text(record.get(f)) for k, f in {"ifsc": "ifsc", "accountHolderName": "account_holder_name", "bankName": "bank_name", "branchName": "branch_name"}.items() if _text(record.get(f))}
            return {"type": key, "number": number, "verified": True, "message": "Bank account verified. Its details are filled in.", "fill": fill}
        if not ifsc(given.get("ifsc")) or not _text(given.get("accountHolderName")):
            return no("Enter the IFSC code and the account holder name, then verify the account.")
        if ifsc(given.get("ifsc")) != ifsc(record.get("ifsc")):
            return no("The IFSC code does not match the bank's record.")
        if not names_agree(given.get("accountHolderName"), record.get("account_holder_name")):
            return no("The account holder name does not match the bank's record.")
        if pan(given.get("pan")) and pan(record.get("holder_pan")) and pan(given.get("pan")) != pan(record.get("holder_pan")):
            return no("The PAN on this bank account does not match the customer's PAN.")
    return {"type": key, "number": number, "verified": True, "message": "Bank account verified." if key == "BANK" else "Udyam registration number verified."}
