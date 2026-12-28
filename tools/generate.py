"""Build static invitations from a private semicolon-separated UTF-8 CSV."""
import argparse
import csv
import json
import secrets
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("source", type=Path)
parser.add_argument("private", type=Path)
parser.add_argument("--url", default="http://localhost:8000/")
args = parser.parse_args()
folder = args.private.resolve()
if folder.is_relative_to(ROOT) or (args.source.resolve().is_relative_to(ROOT)
        and args.source.resolve() != Path(__file__).with_name("example.csv").resolve()):
    parser.error("Храните исходный список и ссылки вне папки сайта.")
folder.mkdir(parents=True, exist_ok=True)
output = ROOT / "invitations"
output.mkdir(exist_ok=True)
state = folder / "keys.json"
keys = json.loads(state.read_text()) if state.exists() else {}
with args.source.open(encoding="utf-8-sig", newline="") as source:
    rows = list(csv.DictReader(source, delimiter=";"))
codes = [row["code"].strip() for row in rows]
if not rows or len(set(codes)) != len(rows) or not all(codes) or not all(row["names"].strip() for row in rows):
    parser.error("Проверьте уникальность code и заполнение names.")
links = []
for code, row in zip(codes, rows):
    if code not in keys:
        keys[code] = [secrets.token_hex(16), AESGCM.generate_key(bit_length=256).hex()]
    identifier, key = keys[code]
    payload = json.dumps({"names": row["names"].replace("|", "\n"),
                          "greeting": row.get("greeting", "")}, ensure_ascii=False).encode()
    cipher = AESGCM(bytes.fromhex(key))
    path = output / (identifier + ".bin")
    old = path.read_bytes() if path.exists() else None
    if old is None or cipher.decrypt(old[:12], old[12:], None) != payload:
        nonce = secrets.token_bytes(12)
        path.write_bytes(nonce + cipher.encrypt(nonce, payload, None))
    links.append([code, args.url.rstrip("/") + "/#" + identifier + "." + key])
temp = state.with_suffix(".tmp")
temp.write_text(json.dumps(keys))
temp.replace(state)
with (folder / "links.csv").open("w", encoding="utf-8-sig", newline="") as file:
    writer = csv.writer(file, delimiter=";")
    writer.writerow(["code", "url"])
    writer.writerows(links)
print("Готово приглашений:", len(links))
