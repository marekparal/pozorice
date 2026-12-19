#!/usr/bin/env python3
"""Obnoví výřez jízdních řádů pro 3D model (web/3D/transit.json).

Použití:  python tools/build_transit.py [gtfs.zip]

Bez parametru si stáhne veřejný GTFS IDS JMK (https://kordis-jmk.cz/gtfs/gtfs.zip).
Výřez má omezenou platnost (validFrom–validTo v souboru); po jejím konci model
autobusy podle jízdního řádu neukáže, proto je potřeba skript pouštět po každé
změně jízdních řádů. Zdroj neobsahuje průběh tras, ten se dopočítá přes veřejný
OSRM nad daty OpenStreetMap a je jen orientační.
"""
import csv, io, json, re, sys, tempfile, time, urllib.request, zipfile
from datetime import datetime, timezone
from pathlib import Path

FEED = 'https://kordis-jmk.cz/gtfs/gtfs.zip'
AGENT = {'User-Agent': 'Pozorice-Web-Transit/1.0'}
out = Path(__file__).resolve().parents[1] / 'web/3D/transit.json'


def get(url, timeout):
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=timeout) as response:
        return response.read()


if len(sys.argv) > 1:
    z = zipfile.ZipFile(sys.argv[1])
else:
    feed = Path(tempfile.gettempdir()) / 'pozorice-gtfs.zip'
    feed.write_bytes(get(FEED, 180))
    z = zipfile.ZipFile(feed)


missing = sorted({'stops.txt', 'routes.txt', 'trips.txt', 'stop_times.txt', 'calendar.txt', 'calendar_dates.txt', 'api.txt'} - set(z.namelist()))
if missing:
    sys.exit('V balíčku jízdních řádů chybí ' + ', '.join(missing) + '; soubor zůstal beze změny.')


def rows(name):
    return csv.DictReader(io.TextIOWrapper(z.open(name), encoding='utf-8-sig'))


def secs(s):
    h, m, s = map(int, s.split(':'))
    return h * 3600 + m * 60 + s


stops = {r['stop_id']: r for r in rows('stops.txt') if r['location_type'] != '1' and 49.196 < float(r['stop_lat']) < 49.225 and 16.770 < float(r['stop_lon']) < 16.818}
routes = {r['route_id']: r for r in rows('routes.txt') if r['route_type'] == '3'}
trips = {r['trip_id']: r for r in rows('trips.txt') if r['route_id'] in routes}
times = {}
for r in rows('stop_times.txt'):
    if r['stop_id'] in stops and r['trip_id'] in trips:
        times.setdefault(r['trip_id'], []).append(r)
api_trips = {}
for line in z.read('api.txt').decode('utf-8-sig').splitlines():
    match = re.search(r': (\d+)/(\d+) = (\d+)', line)
    if match:
        api_trips[match[3]] = match[2]
pairs, journeys = {}, []
for tid, rr in times.items():
    rr.sort(key=lambda r: int(r['stop_sequence']))
    segments = []
    for a, b in zip(rr, rr[1:]):
        if int(b['stop_sequence']) != int(a['stop_sequence']) + 1:
            continue
        key = a['stop_id'] + '~' + b['stop_id']
        pairs[key] = (a['stop_id'], b['stop_id'])
        segments.append([key, secs(a['arrival_time']), secs(a['departure_time']), secs(b['arrival_time'])])
    if segments:
        t = trips[tid]
        journeys.append({'id': tid, 'apiTrip': api_trips.get(tid), 'service': t['service_id'], 'line': routes[t['route_id']]['route_short_name'], 'headsign': t['trip_headsign'], 'segments': segments})
if not journeys:
    sys.exit('V jízdních řádech není žádný spoj přes Pozořice; soubor zůstal beze změny.')
paths = {}
for key, (a, b) in pairs.items():
    p, q = stops[a], stops[b]
    coords = f"{p['stop_lon']},{p['stop_lat']};{q['stop_lon']},{q['stop_lat']}"
    data = json.loads(get('https://router.project-osrm.org/route/v1/driving/' + coords + '?overview=full&geometries=geojson', 30))
    if data.get('code') != 'Ok':
        raise RuntimeError('Trasu se nepodařilo spočítat: ' + key)
    paths[key] = data['routes'][0]['geometry']['coordinates']
    time.sleep(1)
services = {t['service'] for t in journeys}
cal = [r for r in rows('calendar.txt') if r['service_id'] in services]
exceptions = [r for r in rows('calendar_dates.txt') if r['service_id'] in services]
payload = {'generated': datetime.now(timezone.utc).isoformat(), 'source': FEED, 'validFrom': min(r['start_date'] for r in cal), 'validTo': max(r['end_date'] for r in cal), 'calendar': cal, 'exceptions': exceptions, 'paths': paths, 'trips': journeys}
out.write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(len(journeys), 'spojů;', len(paths), 'úseků;', payload['validFrom'], '–', payload['validTo'])
