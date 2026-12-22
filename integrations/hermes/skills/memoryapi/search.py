"""Read-only MemoryAPI lookup for an explicitly requested Hermes search."""

import argparse
import json
import os
import sys
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def search(query):
    base = os.environ.get("MEMORYAPI_URL", "").rstrip("/")
    url = urlsplit(base)
    if (not url.hostname or url.username is not None or url.query or url.fragment
            or url.path):  # a bare origin only; HomeBase's /memoryapi prefix is retired
        raise ValueError("Set MEMORYAPI_URL to the MemoryAPI service base URL.")
    if url.scheme != "https" and (
        url.scheme != "http" or url.hostname not in ("localhost", "127.0.0.1", "::1")
    ):
        raise ValueError("Use HTTPS or an HTTP loopback endpoint.")

    request = Request(
        base + "/api/memories/search",
        data=json.dumps({"query": query, "limit": 3}).encode("utf-8"),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    token = os.environ.get("MEMORYAPI_SEARCH_TOKEN")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    with build_opener(NoRedirect()).open(request, timeout=10) as response:
        body = response.read(262145)
    if len(body) > 262144:
        raise ValueError("MemoryAPI response exceeds the search size limit.")
    payload = json.loads(body)
    if not isinstance(payload, dict) or not isinstance(payload.get("memories"), list):
        raise ValueError("MemoryAPI returned an unexpected search response.")
    results = []
    for item in payload["memories"][:3]:
        if not isinstance(item, dict):
            raise ValueError("MemoryAPI returned an unexpected search record.")
        status = item.get("Status")
        if status is not None and status != "stored":
            continue
        identifier, content = item.get("id"), item.get("Content")
        if not isinstance(identifier, str) or not isinstance(content, str):
            raise ValueError("MemoryAPI returned a record without an ID or content.")
        record = {"id": identifier, "Content": content[:2000]}
        for field in ("Created", "LastUpdated"):
            if isinstance(item.get(field), str):
                record[field] = item[field]
        results.append(record)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("query", nargs="?", help="Search query (or provide it on stdin)")
    args = parser.parse_args()
    query = (args.query if args.query is not None else sys.stdin.read(501)).strip()
    if not 1 <= len(query) <= 500:
        parser.error("Provide a query from 1 to 500 characters.")
    try:
        results = search(query)
    except (URLError, OSError, ValueError, UnicodeError):
        print("MemoryAPI search failed. Check the service URL, access and readiness.",
              file=sys.stderr)
        return 1
    print(json.dumps({"memories": results}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
