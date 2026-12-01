"""Scrub a real email before saving it as a test fixture (the repository is public).

    python3 scripts/scrub_fixture.py RAW.eml OUT.eml --replace "FIRST LAST=Test Actor" ...

Applied to the top-level headers and to every text part (decoded, so quoted-printable
line breaks can't hide a value):

- every Gmail address becomes redacted@gmail.com, keeping any +suffix
  (venkataacts+caf_=jobs=...@gmail.com -> redacted+caf_=jobs=...@gmail.com);
- account-linked tokens in sender links are replaced with REDACTED (see _TOKEN_RULES);
- each --replace OLD=NEW pair is substituted literally. Use it for the recipient's name,
  which can't be detected generically and must not be written into this repository.

Afterwards run packages/ingestion_core/tests/test_fixtures_are_scrubbed.py, and read the
output once by eye: these rules only cover the values seen so far.
"""

import argparse
import re
import sys
from email import message_from_bytes, policy
from email.message import EmailMessage
from pathlib import Path

_GMAIL = re.compile(r"(?<![\w.+-])[\w.]+((?:\+[^@\s<>\"']*)?@gmail\.com)", re.IGNORECASE)

# (pattern, replacement). Each pattern keeps the non-identifying prefix in group 1.
_TOKEN_RULES = [
    # Actors Access: unsubscribe link carries the account number and a per-user key.
    (r"(actorsaccess\.com/unsub/\?a=)\d+((?:&|&amp;)v=)[\w-]+", r"\g<1>0000000\g<2>REDACTED"),
    # Actors Access: the recipient's own profile photo.
    (r"(breakdownservices\.s3\.amazonaws\.com/media/photos/)[^\"'\s<>]+", r"\1REDACTED.jpg"),
    # Actors Access (Nonfat Media) per-message ids.
    (r"(\"email_uuid\":\")[\w-]+", r"\1REDACTED"),
    (r"(X-NFM-Email-Spool-ID:\s*<)[\w-]+", r"\1REDACTED"),
    (r"(X-NFM-Email-NPI:\s*)\d+", r"\1REDACTED"),
]


def _literal(old: str) -> re.Pattern[str]:
    """Match OLD with any whitespace run (including a header fold) between its words."""
    return re.compile(r"\s+".join(re.escape(word) for word in old.split()))


def scrub_text(text: str, replacements: list[tuple[str, str]]) -> str:
    for pattern, repl in _TOKEN_RULES:
        text = re.sub(pattern, repl, text)
    text = _GMAIL.sub(r"redacted\1", text)
    for old, new in replacements:
        text = _literal(old).sub(new, text)
    return text


def scrub(raw: bytes, replacements: list[tuple[str, str]]) -> bytes:
    # Headers are ASCII; scrub them as raw text so folding and order stay as received.
    split = re.search(rb"\r?\n\r?\n", raw)
    if split is None:
        raise ValueError("no blank line between headers and body")
    header = scrub_text(raw[: split.start()].decode("ascii"), replacements)
    msg = message_from_bytes(header.encode("ascii") + raw[split.start() :], policy=policy.default)

    for part in msg.walk():
        if part.get_content_maintype() != "text" or part.is_multipart():
            continue
        assert isinstance(part, EmailMessage)
        content = part.get_content()
        cleaned = scrub_text(content, replacements)
        if cleaned != content:
            part.set_content(
                cleaned,
                subtype=part.get_content_subtype(),
                charset=part.get_content_charset() or "utf-8",
                cte="quoted-printable",
            )
    return msg.as_bytes()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("source", type=Path)
    parser.add_argument("dest", type=Path)
    parser.add_argument(
        "--replace",
        action="append",
        default=[],
        metavar="OLD=NEW",
        help="literal substitution, e.g. the recipient's name (repeatable)",
    )
    args = parser.parse_args()
    pairs = []
    for item in args.replace:
        old, sep, new = item.partition("=")
        if not sep or not old.strip():
            parser.error(f"--replace needs OLD=NEW, got {item!r}")
        pairs.append((old, new))
    args.dest.write_bytes(scrub(args.source.read_bytes(), pairs))
    return 0


if __name__ == "__main__":
    sys.exit(main())
