"""Download the four source casts (CC BY 4.0) into ./../dl_mendeley and verify their SHA-256 from the dataset record."""
import hashlib
import json
import os
import urllib.request

API = 'https://data.mendeley.com/public-api/datasets/bpnmf2vhsk'
OUT = '../dl_mendeley'
WANTED = ('Patient14-2008', 'Patient04-1998')


def get(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'dataset-lookup/1.0'})
    return urllib.request.urlopen(request, timeout=100).read()


os.makedirs(OUT, exist_ok=True)
record = json.loads(get(API))
assert record['data_licence']['short_name'] == 'CC BY 4.0', 'the licence changed, review it before using the data'
folders = {f['id']: f['name'] for f in json.loads(get(API + '/folders/1'))}
for f in record['files']:
    scan, jaw = folders[f['folder_id']], f['filename'].split()[0]
    path = f'{OUT}/{scan}_{jaw}.stl'
    if scan in WANTED and jaw in ('Upper', 'Lower') and not os.path.exists(path):
        data = get(f['content_details']['download_url'])
        assert hashlib.sha256(data).hexdigest() == f['content_details']['sha256_hash'], path
        open(path, 'wb').write(data)
