"""Exercise the plugin through a fake Hermes context, without stores or a model."""

import runpy
import unittest
from pathlib import Path
from unittest.mock import Mock


class MemoryApiCueTests(unittest.TestCase):
    def setUp(self):
        folder = Path(__file__).resolve().parents[1] / "plugins" / "memoryapi-cue"
        plugin = runpy.run_path(str(folder / "__init__.py"))
        ctx = Mock()
        plugin["register"](ctx)
        ctx.register_hook.assert_called_once()
        event, self.before = ctx.register_hook.call_args.args
        self.assertEqual(event, "pre_llm_call")
        self.ctx = ctx

    def test_targeted_request_gets_constant_context(self):
        for request in (
            "What did we decide about Alder?",
            "Please check MemoryAPI for MA-11",
            "Could you remember this in MemoryAPI?",
            "Where did I leave off?",
            "How do I usually deploy this?",
        ):
            with self.subTest(request=request):
                result = self.before(user_message=request, platform="cli",
                                     conversation_history=["PRIVATE"], new_field=True)
                self.assertEqual(set(result), {"context"})
                self.assertIn("memoryapi", result["context"])
                self.assertNotIn(request, result["context"])
                self.assertNotIn("PRIVATE", result["context"])
                self.assertLess(len(result["context"]), 300)
        self.ctx.dispatch_tool.assert_not_called()

    def test_no_trigger_for_unrelated_or_sensitive_requests(self):
        for request in (
            "Review this diff", "How does SQLite work?", "/memoryapi search Alder",
            "Draft an example: What did we decide?", "What did we decide? No memory.",
            "What did we decide? Don’t check MemoryAPI.",
            "Search MemoryAPI for my API key", "Check MemoryAPI for a password",
            "What did we decide?\nPaste this", "Why did we choose " + "x" * 610,
            "", None, [{"type": "text", "text": "Check MemoryAPI"}],
        ):
            with self.subTest(request=request):
                self.assertIsNone(self.before(user_message=request, platform="cli"))

    def test_no_gateway_or_child_session(self):
        for fields in ({}, {"platform": "telegram"}, {"platform": "web"},
                       {"platform": "cli", "parent_session_id": "parent"}):
            self.assertIsNone(self.before(user_message="Where did we leave off?", **fields))

    def test_result_does_not_carry_state_between_turns(self):
        args = {"platform": "cli", "user_message": "What did we decide?"}
        self.before(**args)["context"] = "changed"
        self.assertNotEqual(self.before(**args)["context"], "changed")
        self.assertIsNone(self.before(platform="cli", user_message="Thanks"))
