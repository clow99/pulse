"""Run with python3 -B -m unittest in the page-counts directory."""
import io
import json
import unittest
from datetime import datetime, timezone

from collect import consume, parse
from render import GATE, SITES, hosts, render

LINE = b"2026-12-17T11:19-05:00 gitreaper.dev /\n"


class Counts(unittest.TestCase):
    def test_gateways_are_disjoint_and_exclude_existing_sites(self):
        self.assertEqual(len(SITES), 18)
        self.assertEqual(set(hosts(True)), {GATE})
        self.assertFalse(set(hosts(True)) & set(hosts(False)))
        self.assertFalse(set(SITES) & {
            "cloud.gitreaper.dev", "any2image.com", "cameronlow.com", "pulsewebanalytics.com",
        })
        for gate in (False, True):
            text = render(gate)
            self.assertIn("log_format pulse_count '$pulse_minute $pulse_page';", text)
            self.assertNotIn("$remote_addr", text)
            self.assertNotIn("$http_cookie", text)
            for host in hosts(gate):
                self.assertIn(f'"{host}/" "{host} /";', text)

    def test_offsets_retry_and_incomplete_records(self):
        offsets, sent = {}, []
        def ingest(data):
            consume(io.BytesIO(data), "5:9", True, offsets, lambda: None, sent.extend)
        ingest(LINE + LINE[:-1])
        self.assertEqual(len(sent), 1)
        self.assertEqual(datetime.fromtimestamp(sent[0]["minute"] * 60, timezone.utc).isoformat(),
                         "2026-12-17T16:19:00+00:00")
        ingest(LINE * 2)
        ingest(LINE * 2)
        self.assertEqual(len(sent), 2)
        self.assertNotEqual(sent[0]["id"], sent[1]["id"])
        offsets.clear()
        ingest(LINE * 2)
        self.assertEqual(sent[:2], sent[2:])
        self.assertEqual(set(sent[0]), {"id", "minute", "hostname", "pathname"})
        self.assertNotIn("visitId", json.dumps(sent))

    def test_reject_private_data_and_wrong_gate(self):
        with self.assertRaises(ValueError):
            parse(LINE, hosts(False))
        for path in ("/?id=x", "/dashboard", "/install?ref=a", "/privacy#detail", "/x y", "/install/../"):
            with self.assertRaises(ValueError):
                parse(LINE.replace(b"/", path.encode()), hosts(True))

    def test_no_offset_before_commit_and_stable_paged_replay(self):
        offsets, calls = {}, []
        def send(rows):
            calls.append(rows)
            if len(calls) == 2:
                raise TimeoutError
        def run():
            consume(io.BytesIO(LINE * 501), "test", True, offsets, lambda: None, send)
        with self.assertRaises(TimeoutError):
            run()
        self.assertEqual(list(offsets.values()), [len(LINE) * 500])
        run()
        self.assertEqual([len(rows) for rows in calls], [500, 1, 1])
        self.assertEqual(calls[1], calls[2])

    def test_dst_fall_back_is_unambiguous(self):
        first = parse(b"2026-11-01T01:30-04:00 gitreaper.dev /\n", hosts(True))
        second = parse(b"2026-11-01T01:30-05:00 gitreaper.dev /\n", hosts(True))
        self.assertEqual(second[0] - first[0], 60)


if __name__ == "__main__":
    unittest.main()
