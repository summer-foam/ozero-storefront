"""Create/clean isolated search fixtures through the authenticated Shopify CLI.

No tokens are read or printed. Run with --live; manifests remain in ignored tmp/.
Products have tracked zero stock and are published only to Ozero Headless.
"""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import uuid

sys.stdout.reconfigure(encoding="utf-8")
parser = argparse.ArgumentParser()
parser.add_argument("action", choices=["seed", "cleanup"])
parser.add_argument("--live", action="store_true", required=True)
parser.add_argument("--count", type=int, default=255)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
work = root / "tmp" / "search-qa"
work.mkdir(parents=True, exist_ok=True)
manifest_path = work / "manifest.json"
match = re.search(r"^NUXT_SHOPIFY_STORE_DOMAIN=(.+)$", (root / ".env.development").read_text(encoding="utf-8"), re.M)
assert match, "Development env has no Shopify store"
store = match[1].strip().strip("\"'").removeprefix("https://").removeprefix("http://").rstrip("/")
assert re.fullmatch(r"[a-z0-9-]+\.myshopify\.com", store), "Unexpected store domain"
env = {**os.environ, "SHOPIFY_CLI_AGENT_INFO": "n:Codex|p:OpenAI", "SHOPIFY_CLI_AGENT_IDS": "r:search-repair-20260908"}

def execute(query, mutations=False):
    query_file = work / "operation.graphql"
    output = work / "response.json"
    query_file.write_text(query, encoding="utf-8")
    if output.exists():
        output.unlink()
    # Only validated domain and generated local paths enter the shell command.
    quote = lambda value: "'" + str(value).replace("'", "''") + "'"
    command = "& shopify store execute --store " + quote(store) + " --query-file " + quote(query_file) + " --output-file " + quote(output) + " --json"
    if mutations:
        command += " --allow-mutations"
    result = subprocess.run(["powershell", "-NoProfile", "-Command", command], env=env, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180, creationflags=subprocess.CREATE_NO_WINDOW)
    if result.returncode or not output.exists():
        raise RuntimeError("Shopify CLI operation failed: " + result.stderr[-1500:])
    data = json.loads(output.read_text(encoding="utf-8-sig"))
    if data.get("errors"):
        raise RuntimeError(str(data["errors"]))
    return data.get("data", data)

def save(manifest):
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

def chunks(items):
    for start in range(0, len(items), 25):
        yield items[start:start + 25]

if args.action == "seed":
    assert 251 <= args.count <= 300
    assert not manifest_path.exists() or json.loads(manifest_path.read_text())["cleaned"], "Clean the previous manifest first"
    publications = execute("query { publications(first: 20) { nodes { id name } } }")["publications"]["nodes"]
    publication = next(item for item in publications if item["name"] == "Ozero Headless")
    marker = "ozerosearchqa" + uuid.uuid4().hex[:12]
    manifest = {"store": store, "marker": marker, "publication": publication["id"], "products": [], "cleaned": False}
    save(manifest)
    for batch in chunks(list(range(1, args.count + 1))):
        fields = []
        for index in batch:
            fields.append(f'''p{index}: productSet(synchronous: true, input: {{
              title: "{marker} {index:03}", handle: "{marker}-{index:03}", status: ACTIVE,
              tags: ["{marker}"], descriptionHtml: "Temporary search QA fixture. Not for sale.",
              productOptions: [{{name: "Title", values: [{{name: "Default Title"}}]}}],
              variants: [{{optionValues: [{{optionName: "Title", name: "Default Title"}}], price: "9999.00",
                inventoryPolicy: DENY, inventoryItem: {{tracked: true}}}}]
            }}) {{ product {{ id handle }} userErrors {{ field message }} }}''')
        data = execute("mutation {" + "\n".join(fields) + "}", True)
        failures = []
        for value in data.values():
            if value.get("product"):
                manifest["products"].append(value["product"])
            failures.extend(value.get("userErrors", []))
        save(manifest)
        assert not failures, failures
        print("Created", len(manifest["products"]), flush=True)
    for batch in chunks(manifest["products"]):
        query = "mutation {" + "\n".join(f'p{index}: publishablePublish(id: "{item["id"]}", input: [{{publicationId: "{publication["id"]}"}}]) {{ userErrors {{ field message }} }}' for index, item in enumerate(batch)) + "}"
        data = execute(query, True)
        assert all(not value["userErrors"] for value in data.values()), data
        print("Published batch", len(batch), flush=True)
    print(json.dumps({"marker": marker, "count": len(manifest["products"]), "store": store}), flush=True)
else:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    assert manifest["store"] == store
    marker = manifest["marker"]
    assert re.fullmatch(r"ozerosearchqa[0-9a-f]{12}", marker)
    for batch in chunks(manifest["products"]):
        # Verify every current remote product against the exact recorded handle and marker before deleting it.
        ids = json.dumps([item["id"] for item in batch])
        remote = execute('query { nodes(ids: ' + ids + ') { ... on Product { id handle tags } } }')["nodes"]
        present = []
        for expected, actual in zip(batch, remote):
            if actual is None:
                continue
            assert actual["id"] == expected["id"] and actual["handle"] == expected["handle"]
            assert actual["handle"].startswith(marker + "-") and marker in actual["tags"]
            present.append(actual)
        if present:
            query = "mutation {" + "\n".join(f'p{index}: productDelete(input: {{id: "{item["id"]}"}}) {{ deletedProductId userErrors {{ field message }} }}' for index, item in enumerate(present)) + "}"
            data = execute(query, True)
            assert all(not value["userErrors"] and value["deletedProductId"] for value in data.values()), data
        print("Cleaned batch", len(batch), flush=True)
    remaining = execute('query { products(first: 1, query: "tag:' + marker + '") { nodes { id } } }')["products"]["nodes"]
    assert not remaining, "Tagged fixture remains; inspect manifest before cleanup"
    manifest["cleaned"] = True
    save(manifest)
    print("PASS cleanup: no products remain with marker", marker, flush=True)
