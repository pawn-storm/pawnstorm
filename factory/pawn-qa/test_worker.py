"""Tests for worker.py. Run with `python3 factory/pawn-qa/test_worker.py`."""

import sys
import types
from datetime import datetime, timedelta, timezone
from pathlib import Path

# worker.py imports the OpenHands helpers that build.sh bundles beside it.
sys.modules["github_client"] = types.SimpleNamespace(
    GitHubRepository=object, run_repositories=None
)
sys.modules["agent_conversation"] = types.SimpleNamespace(
    AgentConversationDispatcher=None
)
sys.path.insert(0, str(Path(__file__).parent))

import worker  # noqa: E402

NOW = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)
STALE = timedelta(minutes=60)


def at(minutes_ago):
    return (NOW - timedelta(minutes=minutes_ago)).isoformat().replace("+00:00", "Z")


def status(context, state, minutes_ago):
    return {"context": context, "state": state, "created_at": at(minutes_ago)}


def latest(*statuses):
    return worker.latest_statuses(list(statuses))


def test_selection():
    review_ok = status(worker.REVIEW, "success", 30)
    cases = {
        "no review": (latest(), False),
        "review failed": (latest(status(worker.REVIEW, "failure", 5)), False),
        "review passed, no QA yet": (latest(review_ok), True),
        "fresh claim": (latest(status(worker.TESTS, "pending", 10), review_ok), False),
        "stale claim": (latest(status(worker.TESTS, "pending", 90), review_ok), True),
        "QA passed": (latest(status(worker.TESTS, "success", 5), review_ok), False),
        "QA failed before a newer approval": (
            latest(status(worker.REVIEW, "success", 5), status(worker.TESTS, "failure", 20)),
            True,
        ),
        "QA failed after the approval": (
            latest(status(worker.TESTS, "failure", 10), review_ok),
            False,
        ),
        "newest status wins": (
            latest(
                status(worker.REVIEW, "failure", 2),
                status(worker.REVIEW, "success", 30),
            ),
            False,
        ),
    }
    for name, (statuses, expected) in cases.items():
        assert worker.needs_qa(statuses, NOW, STALE) is expected, name


class FakeDispatcher:
    def __init__(self):
        self.delivered = []

    def deliver(self, **kwargs):
        self.delivered.append(kwargs)
        return {"disposition": "created", "conversation_id": "c"}


def make_worker(pulls, statuses_by_sha, config=None):
    qa = worker.PawnQA.__new__(worker.PawnQA)
    qa.repository = "pawn-storm/pawnstorm"
    qa.token_name = "PAWN_GH_QA_TOKEN"
    qa.config = config or {}
    qa.dispatcher = FakeDispatcher()
    qa.posted = []

    def gh_pages(path):
        if path.startswith("/pulls"):
            return pulls
        return statuses_by_sha[path.split("/")[2]]

    def gh(method, path, body=None):
        qa.posted.append((method, path, body))
        return {"created_at": at(0)}

    qa.gh_pages, qa.gh = gh_pages, gh
    worker.datetime = types.SimpleNamespace(
        now=lambda tz: NOW, fromisoformat=datetime.fromisoformat
    )
    return qa


def pull(number, ref=None, draft=False, labels=(), repo="pawn-storm/pawnstorm"):
    return {
        "number": number,
        "draft": draft,
        "labels": [{"name": name} for name in labels],
        "head": {
            "ref": ref or f"factory/issue-{number}",
            "sha": f"sha{number}",
            "repo": {"full_name": repo},
        },
    }


def test_run_claims_and_caps():
    approved = [status(worker.REVIEW, "success", 30)]
    pulls = [
        pull(1),
        pull(2, labels=["needs-human"]),
        pull(3, draft=True),
        pull(4, ref="feature/x"),
        pull(5, repo="someone/fork"),
        pull(6),
        pull(7),
        pull(8),
    ]
    statuses = {f"sha{n}": approved for n in range(1, 9)}
    statuses["sha6"] = [status(worker.TESTS, "pending", 5)] + approved
    qa = make_worker(pulls, statuses)
    qa.run()
    started = [d["subject"] for d in qa.dispatcher.delivered]
    # Only #1, #7 and #8 qualify; #6 holds one of the two slots, so only #1 starts.
    assert started == ["pawn-storm/pawnstorm:pr:1"], started
    assert qa.posted == [
        (
            "POST",
            "/statuses/sha1",
            {"state": "pending", "context": worker.TESTS, "description": "QA in progress"},
        )
    ]
    delivered = qa.dispatcher.delivered[0]
    assert delivered["head"] == "sha1"
    assert "pull request #1" in delivered["prompt"] and "sha1" in delivered["prompt"]


def test_idle_run_starts_nothing():
    qa = make_worker([pull(1)], {"sha1": [status(worker.TESTS, "success", 5)]})
    qa.run()
    assert qa.dispatcher.delivered == [] and qa.posted == []


if __name__ == "__main__":
    for name, test in list(globals().items()):
        if name.startswith("test_"):
            test()
            print("ok", name)
