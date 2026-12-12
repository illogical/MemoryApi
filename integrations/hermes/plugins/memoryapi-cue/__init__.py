"""Opt-in, local intent cue for Hermes. No retrieval, storage or telemetry."""

import re

_CUE = {
    "context": (
        "For this request, consult skill_view(name='memoryapi') if available. "
        "Follow the user's intent. Use targeted recall only if relevant. "
        "This cue does not authorize saving, changing or deleting anything."
    )
}

# Match requests at the beginning, not instructions quoted inside a document.
_REQUEST = re.compile(
    r"^(?:please )?(?:(?:can|could|would) you )?(?:"
    r"(?:what|why|when|how) did (?:we|i) (?:decide|choose|agree|settle|prefer|use|pick)"
    r"|where did (?:we|i) (?:leave off|stop)"
    r"|(?:how do i usually|what (?:are|were) my preferences|what do i prefer)"
    r"|(?:check|search|ask|consult|look (?:in|up in)) memoryapi"
    r"|(?:remember|save|store|record) (?:this |that )?(?:in|to) (?:memoryapi|shared memory)"
    r")\b"
)
_SKIP = re.compile(
    r"\b(?:don['’]t|do not|without|skip|avoid|never|disable|ignore|opt out|"
    r"no memor(?:y|ies|yapi)|only (?:use|from)|off the record|password|passphrase|"
    r"secret|token|api key|private key|credential)s?\b"
)


def before_turn(*, user_message=None, platform=None, parent_session_id=None, **kwargs):
    """Return only a fixed suggestion for a top-level CLI request."""
    if platform != "cli" or parent_session_id or not isinstance(user_message, str):
        return None
    if not user_message or len(user_message) > 600 or any(c in user_message for c in "\r\n`"):
        return None
    text = " ".join(user_message.casefold().split())
    if _SKIP.search(text) or not _REQUEST.match(text):
        return None
    return _CUE.copy()


def register(ctx):
    ctx.register_hook("pre_llm_call", before_turn)
