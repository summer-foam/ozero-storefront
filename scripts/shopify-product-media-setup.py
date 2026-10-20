"""Apply the reviewed 2026-10-20 media classification via Shopify CLI.

Requires the original read-only audit JSON and explicit --apply. Never deletes files.
The audit doubles as the before-state backup for variant image associations.
"""
import argparse
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

# One-based positions in the reviewed audit, not in a future/reordered catalog.
DETAILS = {
    '8839110295687': [3, 4, 6], '8849091035271': [3, 4, 6],
    '8849135075463': [5, 6, 7, 8], '8849135140999': [3, 4],
    '8849135272071': [3, 4, 6], '8849135960199': [2, 3, 6],
    '8849136124039': [4, 5, 6, 7], '8849136320647': [6],
    '8903128023175': [4, 5, 6, 7, 8], '8903194443911': [3, 4, 5],
    '8903217840263': [4, 5, 6, 7], '8903239532679': [3, 4, 5, 6, 7],
    '8903324106887': [4, 5, 6, 7, 8], '8904784347271': [10],
    '8904787165319': [2, 5, 6, 7, 8], '8904793915527': [],
    '8904810823815': [2, 4, 7], '8904814035079': [2, 3, 6, 7],
    '8905119891591': [5, 6, 7, 8, 9], '8905192702087': [4, 5],
    '8913276534919': [7, 8, 9, 10], '8913310777479': [8, 9, 10],
}
EXCLUDED = {'8849136320647': [2, 4, 5]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--audit', type=Path, required=True)
    parser.add_argument('--store', required=True)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    catalog = json.loads(args.audit.read_text(encoding='utf-8'))
    products = catalog['products']['nodes']
    if catalog['products']['pageInfo']['hasNextPage']:
        raise RuntimeError('Audit must include the entire catalog')
    cli = shutil.which('shopify.cmd') or shutil.which('shopify')
    if not cli:
        raise RuntimeError('Shopify CLI not found')
    with tempfile.TemporaryDirectory(prefix='ozero-media-') as directory:
        work = Path(directory)

        def execute(query, variables=None, mutate=False):
            query_file = work / 'operation.graphql'
            variables_file = work / 'variables.json'
            output_file = work / 'result.json'
            query_file.write_text(query, encoding='utf-8')
            variables_file.write_text(json.dumps(variables or {}), encoding='utf-8')
            output_file.unlink(missing_ok=True)
            command = [cli, 'store', 'execute', '--store', args.store, '--query-file', str(query_file),
                       '--variable-file', str(variables_file), '--json', '--output-file', str(output_file)]
            if mutate:
                command.append('--allow-mutations')
            subprocess.run(command, check=True, capture_output=True, timeout=60)
            result = json.loads(output_file.read_text(encoding='utf-8'))
            for value in result.values():
                if isinstance(value, dict) and value.get('userErrors'):
                    raise RuntimeError(value['userErrors'])
            return result

        metafields = []
        for product in products:
            product_id = product['id'].split('/')[-1]
            if product_id not in DETAILS:
                raise RuntimeError(f'Unreviewed product: {product_id}')
            for key, indexes in [('detail_images', DETAILS[product_id]), ('excluded_gallery_images', EXCLUDED.get(product_id, []))]:
                ids = [product['media']['nodes'][index - 1]['id'] for index in indexes]
                metafields.append({'ownerId': product['id'], 'namespace': 'custom', 'key': key,
                                   'type': 'list.file_reference', 'value': json.dumps(ids), 'compareDigest': None})
            print(product_id, 'detail:', len(DETAILS[product_id]), 'excluded:', len(EXCLUDED.get(product_id, [])))
        if not args.apply:
            print('Dry run. Add --apply to create definitions and classify the reviewed media.')
            return

        definitions = execute('query { metafieldDefinitions(first: 100, ownerType: PRODUCT) { nodes { namespace key type { name } access { storefront } } } }')['metafieldDefinitions']['nodes']
        for key, name in [('detail_images', 'Product detail images'), ('excluded_gallery_images', 'Hidden gallery images')]:
            existing = next((item for item in definitions if item['namespace'] == 'custom' and item['key'] == key), None)
            if existing:
                if existing['type']['name'] != 'list.file_reference' or existing['access']['storefront'] != 'PUBLIC_READ':
                    raise RuntimeError(f'Incompatible existing definition: {key}')
                continue
            execute('mutation($definition: MetafieldDefinitionInput!) { metafieldDefinitionCreate(definition: $definition) { createdDefinition { id } userErrors { field message } } }',
                    {'definition': {'name': name, 'namespace': 'custom', 'key': key, 'type': 'list.file_reference',
                                    'ownerType': 'PRODUCT', 'access': {'storefront': 'PUBLIC_READ'},
                                    'validations': [{'name': 'file_type_options', 'value': '["Image"]'}]}}, True)
        # compareDigest:null refuses to overwrite any classification created since this audit.
        for start in range(0, len(metafields), 25):
            execute('mutation($metafields: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $metafields) { metafields { ownerType namespace key value } userErrors { field message code } } }',
                    {'metafields': metafields[start:start + 25]}, True)
        for product in products:
            if product['id'].split('/')[-1] not in ['8849135140999', '8903194443911']:
                continue
            updates = [{'id': variant['id'], 'mediaId': product['media']['nodes'][0]['id']}
                       for variant in product['variants']['nodes'] if not variant.get('image')]
            if updates:
                execute('mutation($productId: ID!, $variants: [ProductVariantsBulkInput!]!) { productVariantsBulkUpdate(productId: $productId, variants: $variants) { productVariants { id image { url } } userErrors { field message } } }',
                        {'productId': product['id'], 'variants': updates}, True)
        actual = execute('query { products(first: 50) { nodes { id detail: metafield(namespace:"custom", key:"detail_images") { value } excluded: metafield(namespace:"custom", key:"excluded_gallery_images") { value } variants(first:100) { nodes { id image { url } } } } pageInfo { hasNextPage } } }')
        for product in actual['products']['nodes']:
            for key, alias in [('detail_images', 'detail'), ('excluded_gallery_images', 'excluded')]:
                expected = next(item['value'] for item in metafields if item['ownerId'] == product['id'] and item['key'] == key)
                if json.loads(product[alias]['value']) != json.loads(expected):
                    raise RuntimeError(f'Classification readback mismatch: {product["id"]}')
            if product['id'].split('/')[-1] in ['8849135140999', '8903194443911']:
                if any(not variant['image'] for variant in product['variants']['nodes']):
                    raise RuntimeError('Missing variant photography after update')
        backup = args.audit.with_name('shopify-media-classification-readback.json')
        backup.write_text(json.dumps(actual, ensure_ascii=False, indent=2), encoding='utf-8')
        print('Verified classification and variant images. Readback:', backup)


if __name__ == '__main__':
    main()
