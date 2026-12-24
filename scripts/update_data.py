"""Refresh MLIT station groups and Toei departures. Only the processed data is published."""
import hashlib
import io
import json
import math
import zipfile
from collections import defaultdict
from datetime import date
from pathlib import Path
from urllib.request import urlopen

MLIT = "https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-25/N02-25_GML.zip"
ODPT = "https://api-public.odpt.org/api/v4/odpt:"
ROUTES = {
    "Arakawa": "荒川線",
    "Asakusa": "1号線浅草線",
    "Mita": "6号線三田線",
    "NipporiToneri": "日暮里・舎人ライナー",
    "Oedo": "12号線大江戸線",
    "Shinjuku": "10号線新宿線",
}
OUTPUT = Path(__file__).resolve().parents[1] / "src" / "rail.json"


def download(url):
    with urlopen(url, timeout=75) as response:
        return response.read()


def midpoint(points):
    """Length-weighted center of a station's platform geometry, in local coordinates."""
    scale = math.cos(math.radians(points[0][1]))
    x = y = length = 0
    for (x1, y1), (x2, y2) in zip(points, points[1:]):
        weight = math.hypot((x2 - x1) * scale, y2 - y1)
        x += (x1 + x2) / 2 * weight
        y += (y1 + y2) / 2 * weight
        length += weight
    return (x / length, y / length) if length else points[0]


def mean(points):
    return [round(sum(values) / len(values), 6) for values in zip(*points)]


def mlit():
    raw = download(MLIT)
    if hashlib.sha256(raw).hexdigest() != "aaf76af133b2e771e538fabc4646d2e443dc1d5a67b221382a28d744e706cc9f":
        raise ValueError("N02-25 archive changed, verify the new release before importing")
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        features = json.loads(archive.read("N02-25_GML/UTF-8/N02-25_Station.geojson"))["features"]
    groups = defaultdict(lambda: defaultdict(list))
    lines = {}
    names = {}
    lookup = {}
    for item in features:
        p = item["properties"]
        group, code = p["N02_005g"], p["N02_005c"]
        operator, line, name = p["N02_004"], p["N02_003"], p["N02_005"]
        if names.setdefault(group, name) != name or item["geometry"]["type"] != "LineString":
            raise ValueError(group)
        index = lines.setdefault((operator, line), len(lines))
        groups[group][code, index].append(midpoint(item["geometry"]["coordinates"]))
        if operator == "東京都":
            if lookup.setdefault((line, name), (group, index)) != (group, index):
                raise ValueError((line, name))
    stations = []
    for group, parts in sorted(groups.items()):
        lon, lat = mean([mean(points) for points in parts.values()])
        stations.append(dict(id=group, name=names[group], lon=lon, lat=lat,
                             lines=sorted({index for code, index in parts})))
    return stations, list(lines), lookup


def departures(trains, route, calendar, counts):
    # ODPT caps a response at 1000. Never publish a potentially truncated result.
    if not 0 < len(trains) < 1000 or len({t["owl:sameAs"] for t in trains}) != len(trains):
        raise ValueError((route, calendar, len(trains)))
    for train in trains:
        if (train["odpt:operator"] != "odpt.Operator:Toei" or train["odpt:railway"] != route
                or train["odpt:calendar"] != "odpt.Calendar:" + calendar):
            raise ValueError(train["owl:sameAs"])
        first = train["odpt:trainTimetableObject"][0]
        station = first.get("odpt:departureStation")
        # Exclude through services entering from other lines and unconfirmed origins.
        if (station not in train.get("odpt:originStation", []) or train.get("odpt:previousTrainTimetable")
                or not first.get("odpt:departureTime")):
            continue
        totals = counts[station]
        if calendar == "Weekday":
            totals["weekday"] += 1
            if "07:00" <= first["odpt:departureTime"] < "09:00":
                totals["morning"] += 1
        if calendar in ("Saturday", "SaturdayHoliday"):
            totals["saturday"] += 1
        if calendar in ("Holiday", "SaturdayHoliday"):
            totals["holiday"] += 1


def toei(lookup):
    railways = {r["owl:sameAs"]: r for r in json.loads(download(ODPT + "Railway"))}
    services = defaultdict(dict)
    for key, line in ROUTES.items():
        route = "odpt.Railway:Toei." + key
        order = railways[route]["odpt:stationOrder"]
        counts = {s["odpt:station"]: dict(weekday=0, morning=0, saturday=0, holiday=0) for s in order}
        calendars = ["Weekday", "Saturday", "Holiday"] if key == "Arakawa" else ["Weekday", "SaturdayHoliday"]
        for calendar in calendars:
            url = ODPT + f"TrainTimetable?odpt:railway={route}&odpt:calendar=odpt.Calendar:{calendar}"
            departures(json.loads(download(url)), route, calendar, counts)
        for station in order:
            group, index = lookup[line, station["odpt:stationTitle"]["ja"]]
            services[group][index] = counts[station["odpt:station"]]
        print(line, len(counts), flush=True)
    if sum(map(len, services.values())) != len(lookup):
        raise ValueError("Unmatched Toei stations")
    return services


if __name__ == "__main__":
    stations, lines, lookup = mlit()
    services = toei(lookup)
    result = dict(updated=date.today().isoformat(), lines=lines, services=services, stations=stations)
    # Keep one station per line so changes can be reviewed in Git.
    data = json.dumps(result, ensure_ascii=False, separators=(",", ":")).replace('{"id":', '\n{"id":')
    OUTPUT.write_text(data + "\n", encoding="utf-8")
    print(len(stations), "station groups,", len(services), "with Toei service")
