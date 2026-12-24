import json
import unittest

from update_data import OUTPUT, departures, midpoint


class RailDataTest(unittest.TestCase):
    def test_nationwide_snapshot(self):
        data = json.loads(OUTPUT.read_text(encoding="utf-8"))
        stations = {s["id"]: s for s in data["stations"]}
        self.assertEqual(len(stations), len(data["stations"]))
        self.assertEqual(len(stations), 9046)
        self.assertEqual(len(data["services"]), 141)
        self.assertEqual(stations["003700"]["name"], "新宿")
        self.assertEqual(stations["003766"]["name"], stations["003785"]["name"])
        for code, row in stations.items():
            self.assertRegex(code, r"^\d{6}$")
            self.assertTrue(24 < row["lat"] < 46 and 122 < row["lon"] < 146)
            self.assertTrue(row["lines"])
        for code, services in data["services"].items():
            for index, counts in services.items():
                self.assertIn(int(index), stations[code]["lines"])
                self.assertEqual(data["lines"][int(index)][0], "東京都")
                self.assertLessEqual(counts["morning"], counts["weekday"])
        aliases = json.loads((OUTPUT.parent / "readings.json").read_text(encoding="utf-8"))
        self.assertTrue(aliases.keys() <= stations.keys())

    def test_origin_and_calendar(self):
        route = "odpt.Railway:Toei.Shinjuku"
        def train(code, time, origin="a", previous=None):
            return {"owl:sameAs":code, "odpt:railway":route, "odpt:operator":"odpt.Operator:Toei",
                    "odpt:calendar":"odpt.Calendar:Weekday", "odpt:originStation":[origin],
                    "odpt:previousTrainTimetable":previous,
                    "odpt:trainTimetableObject":[{"odpt:departureTime":time, "odpt:departureStation":"a"}]}
        trips = [train("1","07:00"),train("2","08:59"),train("3","09:00"),
                 train("4","07:20","elsewhere"), train("5","08:30",previous=["other"])]
        counts = {"a":dict(weekday=0, morning=0, saturday=0, holiday=0)}
        departures(trips, route, "Weekday", counts)
        self.assertEqual(counts["a"],dict(weekday=3, morning=2, saturday=0, holiday=0))
        with self.assertRaises(ValueError):
            departures(trips * 200, route, "Weekday", counts)
        for trip in trips:
            trip["odpt:calendar"] = "odpt.Calendar:SaturdayHoliday"
        departures(trips, route, "SaturdayHoliday", counts)
        self.assertEqual(counts["a"],dict(weekday=3, morning=2, saturday=3, holiday=3))

    def test_station_center(self):
        self.assertEqual(midpoint([(130, 35), (131, 35), (134, 35)]), (132, 35))
