"""Create the four merchant-owned support definitions; never publish placeholder copy.

Usage: python scripts/shopify-support-setup.py --store <shop>.myshopify.com [--apply]
Without --apply, emit reviewable definition inputs only. Existing definitions must
match the expected fields/access; incompatibilities are reported, never overwritten.
"""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
CREATE = '''mutation SupportDefinition($definition: MetaobjectDefinitionCreateInput!) {
  metaobjectDefinitionCreate(definition: $definition) {
    metaobjectDefinition { id type }
    userErrors { field message }
  }
}'''
LOOKUP = '''query SupportDefinitionLookup($type: String!) {
  metaobjectDefinitionByType(type: $type) {
    id type access { storefront }
    capabilities { publishable { enabled } translatable { enabled } }
    fieldDefinitions { key type { name } validations { name value } }
  }
}'''

def field(key, name, kind='single_line_text_field', required=False, validations=None):
    result = {'key': key, 'name': name, 'type': kind, 'required': required}
    if validations:
        result['validations'] = validations
    return result

def definitions():
    toggle = field('enabled', 'Enabled (blank means enabled)', 'boolean')
    order = field('sort_order', 'Sort order', 'number_integer')
    return [
        {'type': 'about_section', 'name': 'About - section', 'displayNameKey': 'title', 'fieldDefinitions': [
            field('title', 'Title', 'multi_line_text_field', True), field('eyebrow', 'Eyebrow'),
            field('body', 'Body', 'multi_line_text_field'), field('secondary_body', 'Second paragraph', 'multi_line_text_field'),
            field('image', 'Image', 'file_reference', validations=[{'name': 'file_type_options', 'value': '["Image"]'}]),
            field('image_alt', 'Image description'), field('button_label', 'Primary button label'), field('button_url', 'Primary button URL'),
            field('secondary_button_label', 'Secondary button label'), field('secondary_button_url', 'Secondary button URL'), toggle,
        ]},
        {'type': 'about_item', 'name': 'About - metric, value or step', 'displayNameKey': 'title', 'fieldDefinitions': [
            field('title', 'Title', required=True), field('section', 'About section', 'metaobject_reference', True,
                [{'name': 'metaobject_definition_id', 'value': 'about_section'}]),
            field('body', 'Description', 'multi_line_text_field'), field('value', 'Metric value'), field('kicker', 'Step number'),
            field('icon', 'Lucide icon'), order, toggle,
        ]},
        {'type': 'faq_category', 'name': 'FAQ - category', 'displayNameKey': 'title', 'fieldDefinitions': [
            field('title', 'Title', required=True), field('description', 'Description', 'multi_line_text_field'), order, toggle,
        ]},
        {'type': 'faq_item', 'name': 'FAQ - question', 'displayNameKey': 'question', 'fieldDefinitions': [
            field('question', 'Question', required=True), field('answer', 'Answer', 'multi_line_text_field', True),
            field('category', 'FAQ category', 'metaobject_reference', True,
                [{'name': 'metaobject_definition_id', 'value': 'faq_category'}]), order, toggle,
        ]},
    ]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store', required=True)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    if not re.fullmatch(r'[a-z0-9-]+\.myshopify\.com', args.store):
        parser.error('Expected a myshopify.com domain')
    work = ROOT / 'tmp' / 'support-content'
    work.mkdir(parents=True, exist_ok=True)
    env = {**os.environ, 'SHOPIFY_CLI_AGENT_INFO': 'n:Codex|p:OpenAI', 'SHOPIFY_CLI_AGENT_IDS': 'r:support-content-20260908'}

    def execute(query, variables, mutation=False):
        query_path, variables_path, output_path = [work / name for name in ['operation.graphql', 'variables.json', 'response.json']]
        query_path.write_text(query, encoding='utf-8')
        variables_path.write_text(json.dumps(variables), encoding='utf-8')
        if output_path.exists():
            output_path.unlink()
        quote = lambda text: "'" + str(text).replace("'", "''") + "'"
        command = '& shopify.cmd store execute --store ' + quote(args.store) + ' --query-file ' + quote(query_path) + ' --variable-file ' + quote(variables_path) + ' --output-file ' + quote(output_path) + ' --json'
        if mutation:
            command += ' --allow-mutations'
        result = subprocess.run(['powershell', '-NoProfile', '-Command', command], env=env, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120, creationflags=subprocess.CREATE_NO_WINDOW)
        if result.returncode or not output_path.exists():
            raise RuntimeError('Shopify CLI failed: ' + result.stderr[-1000:])
        payload = json.loads(output_path.read_text(encoding='utf-8-sig'))
        if payload.get('errors'):
            raise RuntimeError(str(payload['errors']))
        return payload.get('data', payload)

    ids = {}
    for definition in definitions():
        definition.update(access={'storefront': 'PUBLIC_READ'}, capabilities={'publishable': {'enabled': True}, 'translatable': {'enabled': True}})
        for item in definition['fieldDefinitions']:
            for rule in item.get('validations', []):
                if rule['name'] == 'metaobject_definition_id':
                    rule['value'] = ids.get(rule['value'], rule['value'])
        (work / (definition['type'] + '.json')).write_text(json.dumps({'definition': definition}, indent=2), encoding='utf-8')
        if not args.apply:
            print('Prepared', definition['type'])
            continue
        existing = execute(LOOKUP, {'type': definition['type']})['metaobjectDefinitionByType']
        if existing:
            fields = {item['key']: item for item in existing['fieldDefinitions']}
            assert existing['access']['storefront'] == 'PUBLIC_READ', 'Existing definition lacks Storefront access'
            assert all(existing['capabilities'][key]['enabled'] for key in ['publishable', 'translatable']), 'Existing capabilities differ'
            for expected in definition['fieldDefinitions']:
                actual = fields.get(expected['key'])
                assert actual and actual['type']['name'] == expected['type'], 'Existing field type differs: ' + expected['key']
                for validation in expected.get('validations', []):
                    assert validation in actual['validations'], 'Existing validation differs: ' + expected['key']
            ids[definition['type']] = existing['id']
            print('Verified existing', definition['type'])
            continue
        result = execute(CREATE, {'definition': definition}, True)['metaobjectDefinitionCreate']
        if result['userErrors']:
            raise RuntimeError(str(result['userErrors']))
        ids[definition['type']] = result['metaobjectDefinition']['id']
        print('Created', definition['type'], flush=True)
    (work / 'setup-result.json').write_text(json.dumps({'store': args.store, 'definitions': ids}, indent=2), encoding='utf-8')

if __name__ == '__main__':
    main()
