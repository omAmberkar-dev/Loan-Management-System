"""Sign-in security code. Made and checked here on the server; the browser only ever gets a picture and an id.

The code is case-sensitive, used once, and valid for CODE_TTL_S seconds (plus a short grace for the round trip).
It is drawn with per-letter tilt and offset, a sine warp, crossing lines and speckle, so it is awkward for scripts and
OCR. No picture code is a guarantee against a determined model: rate limits on sign-in matter more.

State is a small in-memory map of id -> code. It is connection-state, not business data, and expires on its own.
It needs ONE worker process (like the SAP Bridge registry).
"""

import base64
import hmac
import io
import math
import random
import secrets
import time

from PIL import Image, ImageDraw, ImageFilter, ImageFont

CODE_TTL_S = 30
GRACE_S = 5
CODE_LENGTH = 5
MAX_PENDING = 2000
# Upper and lower case, so the code is case-sensitive; no look-alikes (I l 1, O o 0).
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"

WIDTH, HEIGHT = 190, 64
_rng = random.SystemRandom()
_store: dict[str, tuple[str, float]] = {}  # id -> (code, expires_at)


def _purge(now: float) -> None:
    for key in [k for k, (_, exp) in _store.items() if exp < now]:
        del _store[key]
    # A flood of requests must not grow memory without limit: drop the oldest.
    while len(_store) > MAX_PENDING:
        del _store[min(_store, key=lambda k: _store[k][1])]


def _tone(low: int, high: int) -> tuple[int, int, int]:
    return (_rng.randint(low, high), _rng.randint(low, high), _rng.randint(low, high + 30))


def _render(code: str) -> bytes:
    background = (244, 247, 251)
    base = Image.new("RGB", (WIDTH, HEIGHT), background)
    draw = ImageDraw.Draw(base)

    for _ in range(260):
        draw.point((_rng.randrange(WIDTH), _rng.randrange(HEIGHT)), fill=_tone(150, 215))

    font = ImageFont.load_default(size=36)
    x = _rng.randint(8, 14)
    for ch in code:
        tile = Image.new("RGBA", (52, 58), (0, 0, 0, 0))
        ImageDraw.Draw(tile).text((8, 6), ch, font=font, fill=_tone(20, 90) + (255,))
        tile = tile.rotate(_rng.uniform(-28, 28), resample=Image.Resampling.BICUBIC)
        base.paste(tile, (x, _rng.randint(0, 6)), tile)
        x += _rng.randint(29, 34)

    for _ in range(5):
        draw.line(
            [(_rng.randrange(WIDTH), _rng.randrange(HEIGHT)), (_rng.randrange(WIDTH), _rng.randrange(HEIGHT))],
            fill=_tone(80, 160), width=_rng.randint(1, 2),
        )

    # Sine warp, one column at a time.
    out = Image.new("RGB", (WIDTH, HEIGHT), background)
    amplitude, period, phase = _rng.uniform(2.5, 4.5), _rng.uniform(45, 70), _rng.uniform(0, math.tau)
    for cx in range(WIDTH):
        shift = int(amplitude * math.sin(math.tau * cx / period + phase))
        out.paste(base.crop((cx, 0, cx + 1, HEIGHT)), (cx, shift))

    out = out.filter(ImageFilter.GaussianBlur(0.6))
    buffer = io.BytesIO()
    out.save(buffer, "PNG")
    return buffer.getvalue()


def issue() -> dict:
    """A new code: { captcha_id, image (PNG data URL), expires_in }. The code itself never leaves the server."""
    now = time.monotonic()
    _purge(now)
    code = "".join(secrets.choice(ALPHABET) for _ in range(CODE_LENGTH))
    captcha_id = secrets.token_urlsafe(18)
    _store[captcha_id] = (code, now + CODE_TTL_S + GRACE_S)
    image = base64.b64encode(_render(code)).decode("ascii")
    return {"captcha_id": captcha_id, "image": f"data:image/png;base64,{image}", "expires_in": CODE_TTL_S}


def verify(captcha_id: str, answer: str) -> bool:
    """True only for the exact code (case-sensitive), once, before it expires. Any attempt uses the code up."""
    entry = _store.pop(captcha_id, None)
    if entry is None:
        return False
    code, expires_at = entry
    if time.monotonic() > expires_at:
        return False
    return hmac.compare_digest(answer.encode(), code.encode())
