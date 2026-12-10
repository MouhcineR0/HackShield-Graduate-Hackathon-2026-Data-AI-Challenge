import base64
import io
import json
from pathlib import Path
import unittest
from unittest.mock import patch
from claim import assess, decide, sample


class ClaimTests(unittest.TestCase):
    def test_four_organizer_cases(self):
        expected=json.loads(Path('data/synthetic-dataset/expected-results.json').read_text())
        for case in expected:
            with self.subTest(case=case['claim_id']):
                result=assess(sample(case['claim_id']))
                self.assertEqual(result['decision'],case['coverage_decision'])
                self.assertEqual(result['route'],case['route'])
                self.assertEqual(result['fraud_risk'],case['fraud_risk'])
                self.assertTrue(set(case['required_citations']) <= {c['clause_id'] for c in result['clauses']})
        self.assertEqual(assess(sample('CLM-SYN-001'))['eligible_amount_eur'],1550)

    def test_missing_document_is_review_not_fraud(self):
        form=sample('CLM-SYN-001'); form['repair']=None
        result=assess(form)
        self.assertEqual(result['route'],'human_review')
        self.assertEqual(result['fraud_signals'],[])
        self.assertIsNone(result['eligible_amount_eur'])

    def test_changed_policy_cannot_authorize_rules(self):
        form=sample('CLM-SYN-001')
        form['contract']=form['contract'].replace('Collision damage is covered','Collision damage is excluded')
        self.assertEqual(assess(form)['route'],'human_review')

    def test_invalid_input_and_photo_fail_safely(self):
        self.assertEqual(assess({})['route'],'human_review')
        form=sample('CLM-SYN-001'); form['incident_date']='2026-02-30'
        self.assertEqual(assess(form)['route'],'human_review')
        form=sample('CLM-SYN-001'); form['photo']={'name':'bad.jpg','base64':'aW52YWxpZA=='}
        self.assertEqual(assess(form)['route'],'human_review')

    def test_real_photo_findings_require_review(self):
        form=sample('CLM-SYN-001'); form['photo']={'name':'photo.jpg','base64':base64.b64encode(b'test bytes').decode()}
        finding=dict(damage_visible=True,quality='usable',regions=['left'],damage_types=['dent'],description='Mock photo finding.',confidence=.99)
        result=assess(form,lambda _:finding)
        self.assertEqual(result['route'],'human_review')
        self.assertIsNone(result['eligible_amount_eur'])
        self.assertEqual(result['metrics']['model_calls'],1)

    def test_arbiter_only_needs_serialized_evidence(self):
        evidence=assess(sample('CLM-SYN-001'))['evidence']
        with patch('builtins.open',side_effect=AssertionError('Raw file access')):
            self.assertEqual(decide(json.loads(json.dumps(evidence)))['eligible_amount_eur'],1550)

    def test_untrusted_svg_is_rejected(self):
        form=sample('CLM-SYN-001')
        form['photo']['base64']=base64.b64encode(b'<svg>invented fixture</svg>').decode()
        self.assertEqual(assess(form)['route'],'human_review')

    def test_text_pdf_amount_date_and_page_reference(self):
        form=sample('CLM-SYN-001')
        form['repair']={'name':'estimate.pdf','base64':base64.b64encode(Path('tests/repair-estimate.pdf').read_bytes()).decode()}
        result=assess(form)
        self.assertEqual(result['eligible_amount_eur'],1550)
        amounts=[e for e in result['evidence'] if e['field']=='repair_amount']
        self.assertEqual(amounts[0]['value'],1850)
        self.assertEqual(amounts[0]['page'],1)
        self.assertEqual(amounts[0]['source'],'estimate.pdf')

    def test_scanned_or_empty_pdf_requires_review(self):
        from pypdf import PdfWriter
        writer=PdfWriter(); writer.add_blank_page(width=200,height=200)
        buffer=io.BytesIO(); writer.write(buffer)
        form=sample('CLM-SYN-001')
        form['repair']={'name':'scan.pdf','base64':base64.b64encode(buffer.getvalue()).decode()}
        self.assertEqual(assess(form)['route'],'human_review')


if __name__=='__main__': unittest.main()
