"""Claim intake, evidence extraction and rules. The decision function reads evidence only."""
import base64
from datetime import date
import hashlib
import io
import json
from pathlib import Path
import re
import time

ROOT = Path(__file__).parent
POLICY = ROOT / 'data/synthetic-dataset/contracts/auto-policy-synthetic.md'


def clauses(text):
    return {m[0]: m[1].strip() for m in re.findall(
        r'^## Clause (C-\d+) - [^\n]+\n([\s\S]*?)(?=^## |\Z)', text, re.M)}


def sample(identifier):
    claims = json.loads((ROOT/'data/synthetic-dataset/claims.json').read_text())
    claim = next(c for c in claims if c['claim_id'] == identifier)
    policies = json.loads((ROOT/'data/synthetic-dataset/policies.json').read_text())
    policy = next(p for p in policies if p['policy_id'] == claim['policy_id'])
    files = [{'name': Path(p).name, 'base64': base64.b64encode(
        (ROOT/'data/synthetic-dataset'/p).read_bytes()).decode()} for p in claim['attachments']]
    return dict(claim_id=identifier, incident_date=claim['incident']['date'],
        incident_type=claim['incident']['type'], description=claim['incident']['description'],
        amount=claim['estimated_amount_eur'], policy_id=policy['policy_id'],
        effective_from=policy['effective_from'], effective_to=policy['effective_to'],
        deductible=policy['deductible_eur'], coverage=policy['coverage'], contract=POLICY.read_text(),
        photo=next((f for f in files if f['name'].endswith('.svg')), None),
        repair=next((f for f in files if f['name'].endswith('.txt')), None))


def file_bytes(upload):
    if not isinstance(upload, dict) or not isinstance(upload.get('name'), str):
        raise ValueError('File name and base64 content are required.')
    if not re.fullmatch(r'[^/\\\x00-\x1f]{1,200}', upload['name']):
        raise ValueError('Invalid filename.')
    encoded = upload.get('base64', '')
    if not isinstance(encoded, str) or len(encoded) > 6_666_668:
        raise ValueError('Files must be at most 5 MB.')
    data = base64.b64decode(encoded, validate=True)
    if not 0 < len(data) <= 5_000_000:
        raise ValueError('Files must contain 1 byte to 5 MB.')
    return data


def document_pages(upload):
    data = file_bytes(upload)
    if upload['name'].lower().endswith(('.txt', '.md')):
        text = data.decode('utf-8')
        if '\x00' in text or not text.strip(): raise ValueError('Unreadable text document.')
        return [text]
    if not upload['name'].lower().endswith('.pdf') or not data.startswith(b'%PDF-'):
        raise ValueError('Use a text PDF, TXT or MD document.')
    from pypdf import PdfReader
    pdf = PdfReader(io.BytesIO(data))
    if pdf.is_encrypted or len(pdf.pages) > 20:
        raise ValueError('Encrypted PDFs and PDFs longer than 20 pages are unsupported.')
    pages = [p.extract_text() or '' for p in pdf.pages]
    if not any(len(p.strip()) >= 15 for p in pages):
        raise ValueError('Scanned or empty PDF: OCR is not implemented.')
    if sum(map(len, pages)) > 100_000: raise ValueError('Document is too long.')
    return pages


def money(text):
    text = text.replace(' ', '')
    if ',' in text and '.' in text:
        text = text.replace('.', '').replace(',', '.') if text.rfind(',') > text.rfind('.') else text.replace(',', '')
    elif ',' in text:
        text = text.replace(',', '.') if len(text.rsplit(',', 1)[1]) <= 2 else text.replace(',', '')
    elif re.fullmatch(r'\d{1,3}(?:\.\d{3})+',text):
        text = text.replace('.', '')
    return float(text)


def assess(form, photo_analyzer=None):
    started = time.perf_counter()
    evidence, errors = [], []
    model_calls = 0
    def add(field, value, source, **extra):
        item = dict(id=f'e{len(evidence)+1}', field=field, value=value, source=source, **extra)
        evidence.append(item)
        return item['id']
    try:
        for field in ['claim_id', 'policy_id', 'description', 'incident_type']:
            if not isinstance(form.get(field), str) or not 1 <= len(form[field]) <= 6000:
                raise ValueError(f'Missing or invalid {field}.')
        for field in ['incident_date', 'effective_from', 'effective_to']:
            if date.fromisoformat(form[field]).isoformat() != form[field]: raise ValueError('Invalid date.')
        if form['effective_from'] > form['effective_to']: raise ValueError('Policy dates are reversed.')
        for field in ['amount', 'deductible']:
            if type(form.get(field)) not in (int, float) or not 0 <= form[field] <= 100_000_000:
                raise ValueError(f'Invalid {field}.')
        if not isinstance(form.get('coverage'), list) or not all(isinstance(c, str) for c in form['coverage']):
            raise ValueError('Coverage must be a list.')
        for field in ['claim_id', 'incident_date', 'incident_type', 'description', 'amount']:
            add(field, form[field], 'claim form')
        for field in ['policy_id', 'effective_from', 'effective_to', 'deductible', 'coverage']:
            add(field, form[field], 'policy form')
        contract = form.get('contract', '')
        if not isinstance(contract, str) or len(contract) > 100_000: raise ValueError('Invalid contract.')
        parsed, supported = clauses(contract), clauses(POLICY.read_text())
        verified = set(parsed) == set(supported) and all(
            ' '.join(parsed[k].split()) == ' '.join(supported[k].split()) for k in supported)
        add('supported_policy', verified, 'policy wording')
        for key, text in parsed.items(): add('clause', text, 'policy wording', clause_id=key)
        if not verified: errors.append('Policy wording is outside the supported five-clause contract.')
        repair = form.get('repair')
        if repair:
            try:
                for page, text in enumerate(document_pages(repair), 1):
                    if re.search(r'\b(?:USD|GBP|MAD)\b|[$£]', text): raise ValueError('Only EUR estimates are supported.')
                    for match in re.finditer(r'(?:montant\s+total(?:\s+TTC)?|total(?:\s+TTC)?|repair estimate|amount)\s*[:=]?\s*(?:EUR|€)?\s*([0-9][\d .,]*)', text, re.I):
                        add('repair_amount', money(match[1]), repair['name'], page=page, excerpt=match[0])
                    for match in re.finditer(r'(?:date du devis|estimate date|repair date|date)\s*:\s*(\d{4}-\d{2}-\d{2})', text, re.I):
                        add('repair_date', date.fromisoformat(match[1]).isoformat(), repair['name'], page=page, excerpt=match[0])
            except Exception:
                errors.append('Repair document unreadable or unsupported; verify its amount and date manually.')
        photo = form.get('photo')
        if photo:
            try:
                data = file_bytes(photo)
                if photo['name'].lower().endswith('.svg'):
                    normalized = data.replace(b'\r\n', b'\n').strip()
                    fixtures = {p.read_bytes().replace(b'\r\n', b'\n').strip(): p.name for p in (ROOT/'data/sample-claim').glob('*.svg')}
                    if normalized not in fixtures: raise ValueError('Only supplied SVG fixtures are supported.')
                    finding = dict(damage_visible=fixtures[normalized]=='damage-left-side.svg',
                        description='Supplied synthetic illustration annotation.', method='synthetic fixture', requires_review=False)
                else:
                    model_calls += 1
                    if photo_analyzer is None: raise ValueError('Vision unavailable.')
                    finding = photo_analyzer(data)
                    if finding['quality'] != 'usable': raise ValueError('Unusable photo.')
                    finding = dict(**finding, method='Qwen3-VL-4B', requires_review=True)
                add('damage', finding, photo['name'], sha256=hashlib.sha256(data).hexdigest())
            except Exception:
                errors.append('Photo extraction failed; human verification is required.')
    except Exception:
        errors.append('Invalid claim input: check required fields, dates and amounts.')
    add('processing_errors', errors, 'validation')
    try:
        result = decide(evidence)
    except Exception:
        errors.append('Decision validation failed; human review is required.')
        add('processing_errors', errors, 'output validation')
        result = decide(evidence)
    return dict(**result, evidence=evidence, metrics=dict(
        processing_ms=round((time.perf_counter()-started)*1000, 2), model_calls=model_calls,
        model_api_cost_usd=0, cost_scope='Paid API charges only; compute and queue time excluded.'))


def decide(evidence):
    """No files or model access: conclusions are derived from these records only."""
    def all_facts(field): return [e for e in evidence if e['field'] == field]
    def value(field, default=None): return next((e['value'] for e in reversed(evidence) if e['field'] == field), default)
    def ids(*fields): return [e['id'] for e in evidence if e['field'] in fields]
    signals, reasons = [], []
    def reason(text, fields, clauses):
        reasons.append(dict(text=text, evidence_ids=ids(*fields), clause_ids=clauses))
    collision = value('incident_type') == 'collision'
    if collision:
        if any(e['value'] < value('incident_date') for e in all_facts('repair_date')):
            signals.append(dict(text='Repair estimate predates the declared accident.', weight=.55, evidence_ids=ids('incident_date','repair_date')))
        if any(abs(e['value']-value('amount')) > max(100, e['value']*.2) for e in all_facts('repair_amount')):
            signals.append(dict(text='Claimed amount materially differs from the repair estimate.', weight=.55, evidence_ids=ids('amount','repair_amount')))
    score = round(min(.95, .05 + sum(s['weight'] for s in signals)), 2)
    decision, route, eligible = 'undetermined', 'human_review', None
    damage = value('damage', {})
    incomplete = bool(value('processing_errors')) or (collision and (
        not all_facts('repair_amount') or not all_facts('repair_date') or damage.get('damage_visible') is not True))
    if value('processing_errors') or value('supported_policy') is not True:
        reason('Extraction or policy validation requires human review.', ['processing_errors','supported_policy'], [])
    elif collision and incomplete:
        reason('A readable estimate and clear damage evidence are required.', ['incident_type','damage','processing_errors'], ['C-03'])
    elif damage.get('requires_review'):
        reason('A reviewer must verify the uncalibrated real-photo findings.', ['damage'], ['C-03'])
    elif score >= .5:
        route = 'fraud_review'
        reason('Material contradictions require specialist review; they do not prove fraud.', ['incident_date','amount','repair_date','repair_amount'], ['C-01','C-04'])
    elif value('incident_type') == 'mechanical_failure' and re.search(r'without (?:a |an )?(?:collision|accident)|sans (?:collision|accident)', value('description',''), re.I):
        decision, route = 'not_covered', 'automatic'
        reason('Mechanical failure without collision is excluded.', ['incident_type','description'], ['C-02'])
    elif collision and (not value('effective_from') <= value('incident_date') <= value('effective_to') or 'collision_damage' not in value('coverage',[])):
        decision, route = 'not_covered', 'automatic'
        reason('The incident is outside the policy dates or collision cover.', ['incident_date','effective_from','effective_to','coverage'], ['C-01'])
    elif collision:
        decision, route = 'covered', 'automatic'
        eligible = max(0, min(value('amount'), min(e['value'] for e in all_facts('repair_amount'))) - value('deductible'))
        reason('Collision covered under the supported policy; the deductible is subtracted.', ['incident_type','damage','amount','repair_amount','deductible'], ['C-01','C-05'])
    else:
        reason('The incident type needs human interpretation.', ['incident_type','description'], ['C-03'])
    clause_ids = list(dict.fromkeys(c for r in reasons for c in r['clause_ids']))
    selected = [e for e in evidence if e.get('clause_id') in clause_ids]
    known = {e['id'] for e in evidence}
    if not all(i in known for r in reasons for i in r['evidence_ids']) or {e['clause_id'] for e in selected} != set(clause_ids):
        raise ValueError('Invalid evidence or clause citation.')
    return dict(claim_id=value('claim_id','INVALID'), decision=decision, route=route,
        eligible_amount_eur=eligible, reasons=reasons, clauses=selected,
        fraud_score=score, fraud_signals=signals,
        fraud_risk='unknown' if incomplete and not signals else 'high' if score >= .5 else 'low',
        needs_human_review=route!='automatic', confidence=1 if route=='automatic' else 0,
        confidence_basis='Rule completeness flag, not a probability.')
