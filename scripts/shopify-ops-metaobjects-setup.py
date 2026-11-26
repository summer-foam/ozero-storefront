"""Create the merchant-owned operational Metaobject definitions (social_link, newsletter_promotion).

Usage:
  python scripts/shopify-ops-metaobjects-setup.py --store <shop>.myshopify.com
  python scripts/shopify-ops-metaobjects-setup.py --store <shop>.myshopify.com --apply

Without --apply, prints reviewable MetaobjectDefinitionCreateInput payloads only.
"""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]

CREATE = '''mutation OpsMetaobjectDefinition($definition: MetaobjectDefinitionCreateInput!) {
  metaobjectDefinitionCreate(definition: $definition) {
    metaobjectDefinition { id type }
    userErrors { field message }
  }
}'''

LOOKUP = '''query OpsMetaobjectDefinitionLookup($type: String!) {
  metaobjectDefinitionByType(type: $type) {
    id
    type
    access { storefront }
    capabilities { publishable { enabled } translatable { enabled } }
    fieldDefinitions { key type { name } }
  }
}'''


def field(key, name, kind='single_line_text_field', required=False, validations=None):
    result = {'key': key, 'name': name, 'type': kind, 'required': required}
    if validations:
        result['validations'] = validations
    return result


def definitions():
    return [
        {
            'type': 'social_link',
            'name': 'Footer - social link',
            'displayNameKey': 'label',
            'access': {'storefront': 'PUBLIC_READ'},
            'capabilities': {
                'publishable': {'enabled': True},
                'translatable': {'enabled': True},
            },
            'fieldDefinitions': [
                field('platform', 'Platform', 'single_line_text_field', True, [{
                    'name': 'choices',
                    'value': '["facebook","instagram","tiktok","youtube","x","linkedin","pinterest"]',
                }]),
                field('label', 'Accessible label', 'single_line_text_field', True),
                field('url', 'Profile URL (https://)', 'url', True),
                field('sort_order', 'Sort order', 'number_integer'),
                field('enabled', 'Enabled (blank means enabled)', 'boolean'),
            ],
        },
        {
            'type': 'newsletter_promotion',
            'name': 'Newsletter - welcome promotion',
            'displayNameKey': 'code',
            'access': {'storefront': 'PUBLIC_READ'},
            'capabilities': {
                'publishable': {'enabled': True},
                'translatable': {'enabled': True},
            },
            'fieldDefinitions': [
                field('enabled', 'Promotion enabled', 'boolean', True),
                field('code', 'Discount code', 'single_line_text_field', True),
                field('label', 'Offer label (e.g. 15% off)', 'single_line_text_field', True),
                field('terms', 'Terms and conditions', 'multi_line_text_field'),
                field('eyebrow', 'Popup eyebrow', 'single_line_text_field'),
                field('subtitle', 'Popup subtitle', 'single_line_text_field'),
                field('heading', 'Popup heading', 'single_line_text_field'),
                field('image', 'Popup side image', 'file_reference', False, [{
                    'name': 'file_type_options',
                    'value': '["Image"]',
                }]),
            ],
        },
    ]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store', required=True)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    if not re.fullmatch(r'[a-z0-9-]+\.myshopify\.com', args.store):
        parser.error('Expected a myshopify.com domain')

    defs = definitions()
    if not args.apply:
        print(json.dumps(defs, indent=2))
        return

    work = ROOT / '.data' / 'ops-metaobjects'
    work.mkdir(parents=True, exist_ok=True)
    env = {**os.environ}

    def execute(query, variables, allow_mutations=False):
        q_path = work / 'operation.graphql'
        v_path = work / 'variables.json'
        o_path = work / 'response.json'
        q_path.write_text(query, encoding='utf-8')
        v_path.write_text(json.dumps(variables), encoding='utf-8')
        if o_path.exists():
            o_path.unlink()
        quote = lambda text: "'" + str(text).replace("'", "''") + "'"
        cmd = (
            '& shopify.cmd store execute --store ' + quote(args.store)
            + (' --allow-mutations' if allow_mutations else '')
            + ' --query-file ' + quote(q_path)
            + ' --variable-file ' + quote(v_path)
            + ' --output-file ' + quote(o_path)
            + ' --json'
        )
        proc = subprocess.run(['pwsh', '-NoProfile', '-Command', cmd], env=env, capture_output=True, text=True)
        if proc.returncode != 0 or not o_path.exists():
            raise SystemExit(f'Shopify CLI failed: {proc.stderr or proc.stdout}')
        return json.loads(o_path.read_text(encoding='utf-8'))

    for definition in defs:
        existing = execute(LOOKUP, {'type': definition['type']}).get('data', {}).get('metaobjectDefinitionByType')
        if existing:
            print(f"Already exists: {definition['type']} ({existing['id']})")
            continue
        created = execute(CREATE, {'definition': definition}, allow_mutations=True)
        payload = created.get('data', {}).get('metaobjectDefinitionCreate', {})
        errors = payload.get('userErrors') or []
        if errors:
            raise SystemExit(f"Failed creating {definition['type']}: {errors}")
        print(f"Created: {payload['metaobjectDefinition']['type']} ({payload['metaobjectDefinition']['id']})")


if __name__ == '__main__':
    main()
