"""Build the Jezera runoff scenario from the ČÚZK DMR 5G and OSM inputs.

Usage: python tools/build_odvodneni.py SOURCE_DIR data/odvodneni-jezera.json
Public source files are downloaded into SOURCE_DIR if they are missing.
"""
import argparse
import heapq
import json
from pathlib import Path
import subprocess
from urllib.parse import urlencode
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image
from pyproj import Transformer


NEIGHBORS = [(dy, dx, (dx * dx + dy * dy) ** .5)
             for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dx or dy]
RAIN_MM = 30
RAIN_MINUTES = 45
TOTAL_MINUTES = 120
DT = 20
CELL_FOREST_INFILTRATION = 22
CELL_ROAD_INFILTRATION = 4
OUTLET_HINT = (-583538, -1159021)
S3_MARKER = (-583813, -1158110)
INITIAL_ROADS = {"78087058", "583545345"}
BOUNDS = (-585760, -1160960, -581440, -1155920)
STEP = 8
OSM_BOX = (16.777, 49.209, 16.829, 49.25)
ROAD_WIDTH = {'track': 3.2, 'service': 3.4, 'unclassified': 3.6,
              'path': 1.2, 'footway': 1.2, 'cycleway': 1.8}


def sources(folder):
    left, bottom, right, top = BOUNDS
    width, height = (right - left) // STEP, (top - bottom) // STEP
    params = dict(f='image', bbox=','.join(map(str, BOUNDS)), bboxSR=5514, imageSR=5514,
                  size=f'{width},{height}', format='tiff', pixelType='F32',
                  interpolation='RSP_BilinearInterpolation', renderingRule=json.dumps({'rasterFunction': 'None'}))
    urls = {
        'dmr.tif': 'https://ags.cuzk.gov.cz/arcgis2/rest/services/dmr5g/ImageServer/exportImage?' + urlencode(params),
        'roads.osm': 'https://api.openstreetmap.org/api/0.6/map?bbox=' + ','.join(map(str, OSM_BOX)),
    }
    folder.mkdir(exist_ok=True, parents=True)
    for name, url in urls.items():
        file = folder / name
        if not file.exists():
            temporary = file.with_suffix(file.suffix + '.part')
            subprocess.run(['curl', '-fsSL', '--retry', '2', '--max-time', '60', url,
                            '-o', str(temporary)], check=True)
            temporary.replace(file)
    return dict(bounds=BOUNDS, shape=[height, width], step=STEP, sources=urls)


def drainage(terrain):
    """Fill depressions to their spill level and route flat cells in flood order."""
    height, width = terrain.shape
    values = terrain.ravel().tolist()
    spill = values.copy()
    size = len(values)
    parent = [-1] * size
    visited = bytearray(size)
    queue = []
    for y in range(height):
        for x in range(width):
            if y in (0, height - 1) or x in (0, width - 1):
                index = y * width + x
                visited[index] = True
                heapq.heappush(queue, (spill[index], index))
    order = []
    edge = [[] for _ in range(size)]
    while queue:
        level, index = heapq.heappop(queue)
        order.append(index)
        y, x = divmod(index, width)
        for dy, dx, distance in NEIGHBORS:
            if not (0 <= y + dy < height and 0 <= x + dx < width):
                continue
            other = index + dy * width + dx
            edge[index].append((other, distance))
            if not visited[other]:
                visited[other] = True
                spill[other] = max(values[other], level)
                parent[other] = index
                heapq.heappush(queue, (spill[other], other))
    downstream = parent.copy()
    accumulation = [1] * size
    for index in reversed(order):
        lower = [( (spill[index] - spill[other]) / distance, other)
                 for other, distance in edge[index] if spill[other] < spill[index]]
        if lower:
            downstream[index] = max(lower)[1]
        if downstream[index] >= 0:
            accumulation[downstream[index]] += accumulation[index]
    return downstream, accumulation, order, spill, edge


def osm_network(path, bounds, step):
    project = Transformer.from_crs(4326, 5514, always_xy=True)
    left, _, _, top = bounds
    data = ET.parse(path)
    nodes = {}
    for node in data.findall('node'):
        x, y = project.transform(float(node.attrib['lon']), float(node.attrib['lat']))
        nodes[node.attrib['id']] = ((x - left) / step - .5, (top - y) / step - .5)
    roads, streams = [], []
    for way in data.findall('way'):
        tags = {tag.attrib['k']: tag.attrib['v'] for tag in way.findall('tag')}
        points = [nodes.get(ref.attrib['ref']) for ref in way.findall('nd')]
        if len(points) < 2 or None in points:
            continue
        way_id = way.attrib['id']
        if tags.get('waterway') in ('stream', 'river') and tags.get('tunnel', 'no') == 'no':
            streams.append((way_id, tags.get('name'), points))
        kind = tags.get('highway')
        if (kind in ROAD_WIDTH and tags.get('bridge', 'no') == 'no'
                and tags.get('tunnel', 'no') == 'no' and tags.get('area') != 'yes'):
            roads.append((way_id, kind, points))
    return roads, streams


def road_grid(roads, step, shape):
    height, width = shape
    shares = np.zeros(height * width)
    connections = {}
    for _, kind, points in roads:
        road_width = ROAD_WIDTH[kind]
        previous = -1
        for (x0, y0), (x1, y1) in zip(points, points[1:]):
            distance = max(1, int(4 * np.hypot(x1-x0, y1-y0)))
            for i in range(distance + 1):
                x, y = round(x0 + (x1 - x0) * i / distance), round(y0 + (y1 - y0) * i / distance)
                if not (0 <= x < width and 0 <= y < height):
                    previous = -1
                    continue
                cell = y * width + x
                shares[cell] = min(.7, max(shares[cell], road_width / step))
                if cell != previous and previous >= 0:
                    connections.setdefault(cell, set()).add(previous)
                    connections.setdefault(previous, set()).add(cell)
                previous = cell
    return shares, connections


def clip_line(points, bounds):
    min_x, min_y, max_x, max_y = bounds
    current = []
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        # Densify long OSM segments before clipping and draping over the relief.
        n = max(1, int(np.ceil(np.hypot(bx-ax, by-ay))))
        for k in range(n + 1):
            x, y = ax+(bx-ax)*k/n, ay+(by-ay)*k/n
            if min_x <= x <= max_x and min_y <= y <= max_y:
                point = [round(x-min_x, 2), round(y-min_y, 2)]
                if not current or point != current[-1]:
                    current.append(point)
            elif current:
                if len(current) > 1:
                    yield current
                current = []
    if len(current) > 1:
        yield current


def run(cells, receiver, shares, velocities, step):
    """Route excess water with an explicit, mass-conserving surface store."""
    area = step ** 2
    capacity = (CELL_FOREST_INFILTRATION * (1 - shares) + CELL_ROAD_INFILTRATION * shares) * area * DT / 3_600_000
    mobility = -np.expm1(-DT * velocities / step)
    surface = np.zeros(len(cells))
    received = infiltrated = exited = 0.
    exports = receiver < 0
    forwards = ~exports
    samples = [[0, 0, 0, 0]]
    rates = [np.zeros(len(cells))]
    minute_flow = np.zeros(len(cells))
    for seconds in range(DT, TOTAL_MINUTES * 60 + DT, DT):
        rain = RAIN_MM / 1000 * area * DT / (RAIN_MINUTES * 60) if seconds <= RAIN_MINUTES * 60 else 0.
        received += len(cells) * rain
        surface += rain
        absorbed = np.minimum(surface, capacity)
        surface -= absorbed
        infiltrated += absorbed.sum()
        discharge = surface * mobility
        surface -= discharge
        exited += discharge[exports].sum()
        minute_flow += discharge
        surface += np.bincount(receiver[forwards], weights=discharge[forwards], minlength=len(cells))
        assert abs(received - infiltrated - exited - surface.sum()) < 1e-6 * max(received, 1)
        if seconds % 120 == 0:
            samples.append([round(v, 3) for v in (received, infiltrated, exited, surface.sum())])
            rates.append(minute_flow.copy())
            minute_flow.fill(0)
    return samples, np.array(rates)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source', type=Path)
    cli.add_argument('output', type=Path)
    args = cli.parse_args()
    src = sources(args.source)
    terrain = np.array(Image.open(args.source / 'dmr.tif'), dtype=float)
    assert list(terrain.shape) == src['shape'] and (100 < terrain).all() and (terrain < 750).all()
    height, width = terrain.shape
    flat_terrain = terrain.ravel()
    step = src['step']
    left, _, _, top = src['bounds']
    downstream, accumulation, order, spill, edges = drainage(terrain)
    x, y = round((OUTLET_HINT[0]-left)/step-.5), round((top-OUTLET_HINT[1])/step-.5)
    outlet = max(((y+dy)*width+x+dx for dy in range(-5, 6) for dx in range(-5, 6)),
                 key=lambda i: accumulation[i])
    basin = np.zeros(height * width, dtype=bool)
    basin[outlet] = True
    for n in order:
        if n != outlet and downstream[n] >= 0:
            basin[n] = basin[downstream[n]]
    cells = np.flatnonzero(basin)
    assert 400 < len(cells) < 35000 and len(cells) == accumulation[outlet]
    assert not any(i % width in (0, width-1) or i // width in (0, height-1) for i in cells)
    roads, streams = osm_network(args.source / 'roads.osm', src['bounds'], step)
    baseline = [road for road in roads if road[0] in INITIAL_ROADS]
    assert len(baseline) == 2
    rank = {index: i for i, index in enumerate(order)}
    compact = {index: i for i, index in enumerate(cells)}
    lo_x, hi_x = max(0, int((cells % width).min())-13), min(width-1, int((cells % width).max())+13)
    lo_y, hi_y = max(0, int((cells // width).min())-13), min(height-1, int((cells // width).max())+13)
    grid_width, grid_height = hi_x-lo_x+1, hi_y-lo_y+1
    grid_index = lambda i: (int(i)//width-lo_y)*grid_width + int(i)%width-lo_x
    scenarios = []
    for network in (baseline, roads):
        shares, connections = road_grid(network, step, terrain.shape)
        targets, speed, road_routed = [], [], []
        for index in cells:
            target = downstream[index] if index != outlet else -1
            along_road = False
            if target >= 0:
                candidates = [i for i in connections.get(index, ()) if basin[i] and rank[i] < rank[index]
                              and flat_terrain[i] < flat_terrain[index]]
                if candidates:
                    target = min(candidates, key=lambda i: spill[i])
                    along_road = True
            road_routed.append(along_road)
            targets.append(compact[target] if target >= 0 else -1)
            slope = max(.025, (spill[index]-spill[target])/step) if target >= 0 else .2
            speed.append((.68 if along_road else .13) * min(2, (slope / .12) ** .5))
        effective_shares = shares[cells]
        totals, rates = run(cells, np.array(targets), effective_shares, np.array(speed), step)
        score = rates.max(axis=0)
        strongest = np.argsort(score)[-250:]
        road_cells = np.flatnonzero(effective_shares)
        road_edges = road_cells[np.argsort(score[road_cells])[-170:]]
        chosen = np.unique(np.concatenate((strongest, road_edges)))
        positive = 24  # Same display scale for both runs (m³ per two-minute frame).
        flow = np.rint(255 * np.clip(np.sqrt(rates[:,chosen] / positive),0,1)).astype(int)
        scenarios.append({'totals':totals,'edges':[[grid_index(cells[k]),grid_index(cells[targets[k]])]
                         if targets[k]>=0 else [grid_index(cells[k]),-1] for k in chosen],
                          'flow':flow.tolist(), 'roadEdges':[road_routed[k] for k in chosen]})
    frame = (lo_x, lo_y, hi_x, hi_y)
    road_lines = [dict(id=road_id, path=kind in ('path', 'footway'), initial=road_id in INITIAL_ROADS, points=part)
                  for road_id, kind, points in roads for part in clip_line(points, frame)]
    streams_in_view = [dict(id=way_id, name=name, points=part)
                       for way_id, name, points in streams for part in clip_line(points, frame)]

    def to_view(index):
        return [index % width - lo_x, index // width - lo_y]

    spillway = [to_view(outlet)]
    cursor = outlet
    while downstream[cursor] >= 0:
        cursor = downstream[cursor]
        x, y = to_view(cursor)
        if not (0 <= x < grid_width and 0 <= y < grid_height):
            spillway.append([min(grid_width-1, max(0, x)), min(grid_height-1, max(0, y))])
            break
        spillway.append([x, y])
    assert len(spillway) > 2 and (spillway[-1][0] in (0, grid_width-1) or spillway[-1][1] in (0, grid_height-1))
    assert len(streams_in_view) >= 2 and len({r['id'] for r in road_lines if r['initial']}) == 2
    s3 = [round((S3_MARKER[0]-left)/step-.5-lo_x, 2), round((top-S3_MARKER[1])/step-.5-lo_y, 2)]
    assert basin[(round(s3[1])+lo_y)*width + round(s3[0])+lo_x]
    relief=terrain[lo_y:hi_y+1,lo_x:hi_x+1]
    bounds=[left+lo_x*step,top-(hi_y+1)*step,left+(hi_x+1)*step,top-lo_y*step]
    result={'width':grid_width,'height':grid_height,'step':step,'bounds':bounds,
            'elevation':np.rint(relief.ravel()*10).astype(int).tolist(), 'basin':[grid_index(i) for i in cells],
            'outlet':grid_index(outlet),'roads':road_lines,'streams':streams_in_view,'spillway':spillway,
            's3':s3,'scenarios':scenarios,
            'rain':RAIN_MM,'rainMinutes':RAIN_MINUTES,'minutes':TOTAL_MINUTES,'sampleMinutes':2,
            'forestInfiltration':CELL_FOREST_INFILTRATION,'roadInfiltration':CELL_ROAD_INFILTRATION,
            'sources':src['sources']}
    assert road_lines and np.count_nonzero(shares[cells]) > 50
    args.output.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    print(f'{len(cells)*step**2/10000:.1f} ha, outlet {grid_index(outlet)}, grid {grid_width} × {grid_height}, {len(road_lines)} road segments')
    print('Rain, infiltrated, outlet, surface m³ at 120 min:', *(s['totals'][-1] for s in scenarios))


if __name__ == '__main__':
    main()
