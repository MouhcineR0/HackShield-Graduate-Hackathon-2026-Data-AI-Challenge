"""Build the hackathon report from recorded results; never rerun a model."""
import argparse
import json
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Flowable

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--team',default='docs/report/team.json')
parser.add_argument('--output',default='docs/report/Rengar_Vericlaim_Report.pdf')
args=parser.parse_args()
read=lambda path:json.loads((ROOT/path).read_text(encoding='utf-8'))
team=read(args.team)
live=read('results/live-synthetic.json')
ci=read('results/ci-verification.json')
vision=read('results/previous-vision.json')
previous=read('results/previous-evaluation.json')
examples=read('results/vision-examples.json')['examples']
integration=read('results/previous-live-integration.json')['record']
placeholders=any('[' in str(member) for member in team['members'])
W=174*mm
INK=colors.HexColor('#192c51'); BLUE=colors.HexColor('#1648a6'); PALE=colors.HexColor('#eef3fb'); GRAY=colors.HexColor('#627581')
styles=getSampleStyleSheet()
for name,size,leading,font,color in [('Cover',30,35,'Helvetica-Bold',INK),('Section',22,27,'Helvetica-Bold',INK),
    ('Sub',11.5,16,'Helvetica-Bold',BLUE),('BodyVC',9.7,14.4,'Helvetica',INK),
    ('SmallVC',8,11.5,'Helvetica',GRAY),('CellVC',8.3,11.8,'Helvetica',INK),
    ('HeadVC',8.3,11.8,'Helvetica-Bold',colors.white)]:
    styles.add(ParagraphStyle(name=name,fontName=font,fontSize=size,leading=leading,textColor=color,
        spaceAfter=8 if name not in ['Sub','Section'] else 13))
story=[]
def p(text,style='BodyVC'): return Paragraph(text,styles[style])
def add(text,style='BodyVC'): story.append(p(text,style))
def sub(text): story.append(Spacer(1,4)); add(text,'Sub')
def table(rows,widths=None):
    content=[[p(escape(str(cell)),'HeadVC' if i==0 else 'CellVC') for cell in row] for i,row in enumerate(rows)]
    t=Table(content,colWidths=widths or [W/len(rows[0])]*len(rows[0]),repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),INK),('VALIGN',(0,0),(-1,-1),'TOP'),
        ('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),
        ('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),
        ('ROWBACKGROUNDS',(0,1),(-1,-1),[PALE,colors.white]),
        ('LINEBELOW',(0,1),(-1,-1),.3,colors.HexColor('#d9e3ee'))]))
    story.extend([t,Spacer(1,10)])
def page(number,title):
    if story: story.append(PageBreak())
    add(f'RENGAR / HACKSHIELD E2 / DATA &amp; AI / {number:02d}','SmallVC')
    add(title,'Section')
def pct(value): return f'{value*100:.1f}%'
def link(title,url): add(f'<link href="{escape(url)}" color="#1648a6">{escape(title)}</link>','SmallVC')
def footer(canvas,doc):
    canvas.setStrokeColor(colors.HexColor('#d4deea')); canvas.line(18*mm,17*mm,192*mm,17*mm)
    canvas.setFont('Helvetica',7.3); canvas.setFillColor(GRAY)
    canvas.drawString(18*mm,12*mm,'rengar | VeriClaim | '+('Member identity fields pending' if placeholders else 'HackShield E2 submission report'))
    canvas.drawRightString(192*mm,12*mm,str(doc.page))

class Workflow(Flowable):
    def __init__(self):
        super().__init__()
        self.width=W
        self.height=177
    def draw(self):
        c=self.canv
        def box(x,y,w,label):
            c.setFillColor(PALE); c.setStrokeColor(colors.HexColor('#c9d9ed')); c.roundRect(x,y,w,31,5,fill=1)
            c.setFillColor(INK); c.setFont('Helvetica',8.7); c.drawCentredString(x+w/2,y+12,label)
        def arrow(x,y1,y2):
            c.setStrokeColor(BLUE); c.line(x,y1,x,y2+4)
            path=c.beginPath(); path.moveTo(x-3,y2+5); path.lineTo(x,y2); path.lineTo(x+3,y2+5)
            c.setFillColor(BLUE); c.drawPath(path,fill=1,stroke=0)
        box(0,143,W,'Claim form + selected photo + repair documents + policy wording')
        arrow(W/2,143,127)
        box(0,94,W/2-8,'Qwen: structured photo findings')
        box(W/2+8,94,W/2-8,'Node: form, PDF and policy evidence')
        c.setStrokeColor(BLUE); c.line(W/2,127,W/4,127); c.line(W/2,127,3*W/4,127)
        arrow(W/4,127,125); arrow(3*W/4,127,125)
        c.line(W/4,94,W/4,85); c.line(3*W/4,94,3*W/4,85); c.line(W/4,85,3*W/4,85)
        arrow(W/2,85,77); box(0,46,W,'EvidenceStore: source references, hashes, extracted facts and clauses')
        arrow(W/2,46,31); box(0,0,W,'Policy and risk rules -> validated decision, explanation and citations')

page(1,'VeriClaim')
add('A clearer view of every claim','Cover')
add('Automobile insurance claim review with multimodal evidence, supported policy clauses, an explained risk index and a traceable coverage recommendation.')
table([['Registered squad','Registered member name','Registration email']]+[[team['registered_team_name'],m['name'],m['email']] for m in team['members']], [W*.18,W*.42,W*.40])
if placeholders:
    add('<b>Identity fields require completion before delivery.</b> The registered squad name is rengar. Complete the member names/emails and adjust the rows to the actual registration.','SmallVC')
sub('Delivered implementation')
add('The prototype receives structured incident details, a damage photo, a repair PDF/text file and policy wording. It extracts evidence, checks policy eligibility and contradictions, and returns covered, not covered or undetermined with automatic, human-review or fraud-review routing. Evidence and clause IDs support each recommendation.')
table([['Evidence','Recorded result'],['Fresh official-case check','4/4 coverage decisions and routes matched; 50% required review.'],
    ['Remote code checks','Merged frontend build, core tests and synthetic evaluator passed on GitHub.'],
    ['Historical real-photo test','300 held-out positive VehiDE images; seven-class macro-F1 0.6153.'],
    ['Model training','None. A pretrained Qwen3-VL-4B model is used for photo extraction.']], [W*.36,W*.64])
sub('Repository and live demonstration')
link('Team fork - official branch BRANCH_rengar','https://github.com/MouhcineR0/HackShield-Graduate-Hackathon-2026-Data-AI-Challenge/tree/BRANCH_rengar')
link('Open the public frontend directly','https://itzoverdark-ai-hackathon.hf.space/app/')
link('Hugging Face hosting page and App tab','https://huggingface.co/spaces/itzoverdark/AI-Hackathon')
add('The integration branch rengar and official review branch BRANCH_rengar preserve both the minimal pipeline and the frontend contribution. The public app provides a demonstration alongside the source branch and PDF deliverables.','SmallVC')

page(2,'Architecture and implementation')
story.append(Workflow()); story.append(Spacer(1,14))
table([['Layer','Implementation and choice'],['Frontend','React and Tailwind, bundled with esbuild. One claim workspace, upload previews, Summary/Evidence/Policy tabs and JSON download.'],
    ['Orchestration','Python/Gradio queued API on the same Space origin. Requests are bounded and validated before photo inference.'],
    ['Vision','PyTorch/Transformers/Pillow, pinned Qwen3-VL-4B. Produces damage facts only. Strict JSON parsing; a complete Markdown envelope may be normalized.'],
    ['Evidence and decision','Node 24, Zod, PDF.js and Sharp. The pure decision function receives a validated EvidenceStore, not raw files.']], [W*.24,W*.76])
sub('Traceability and failure handling')
add('Evidence includes source filenames, document pages, original-photo SHA-256 and model/prompt provenance. Applicable clauses are selected from the supplied policy. Schema validation checks the output; citation validation checks every referenced evidence ID and clause. Deterministic rule-output comparison rejects unsupported outcomes, calculations and references.')
add('Missing evidence, unreadable PDFs, invalid model outputs, unavailable inference and unverified policy wording require rejection of invalid input or human review. Inference failure is never substituted with a no-damage answer. All real-photo findings require human verification.')
sub('Modifications to the starter')
add('Implemented the extraction/evidence/contract/decision pipeline and its tests; added the pretrained vision adapter and prompt, Gradio orchestration, hosted frontend, pinned deployment dependencies, evaluation records and reproducible checks. The final version reuses the existing working core and incorporates Rachid\'s frontend branch. The organizer\'s samples, schemas and reference documents are retained.')

page(3,'Data and experimental protocol')
table([['Data','Use and interpretation'],['Organizer supplied cases','Four public development cases, expected decisions, a five-clause policy, repair text and exact annotated SVG illustrations. Synthetic rule regressions.'],
    ['Historical authored scenarios','48 frozen scenarios plus 3 resilience cases, alongside the 4 official cases. Labels were authored with the implementation, not independently adjudicated.'],
    ['VehiDE photographs','100 development images and 300 held-out positive damage images. Source instance labels converted to seven image-level damage categories. Real photos, not complete insurance/fraud dossiers.']], [W*.29,W*.71])
sub('Model selection and controls')
add('Four pretrained 2B/4B and V3/V5 prompt configurations were compared on development data. 4B/V5 was selected on development macro-F1. Its final 300-image test was then observed and is retained as historical evidence; it was not rerun for this release. No model weights were trained or fine-tuned.')
add('The benchmark excluded the earlier pilot and checked exact/perceptual duplication and filename-based capture proxies. These proxies do not establish true vehicle identity. Forty proposed COCO negatives were withdrawn after human review found visible damage. No accepted undamaged controls are included, so specificity is unmeasured.')
sub('Pinned configuration')
add('Model: Qwen/Qwen3-VL-4B-Instruct.<br/>Revision: ebb281ec70b05090aa6165b016eac8ec08e71b17.<br/>FP16, SDPA, maximum image side 1024, 512 output tokens, greedy decoding, repetition penalty 1.1 and seed 42. Prompt: damage-v5-audited.')
add('Historical benchmark: Colab Tesla T4, Torch 2.14.1+cu130, Transformers 5.27.0. The deployed Space uses Torch 2.13.0 and Torchvision 0.28.0 for its platform. Timing from these environments is reported separately.','SmallVC')
sub('Evaluation protocol and data handling')
add('Compare synthetic outputs with the organizer\'s expected decision, route, risk label and required citations. Count all nonautomatic routes in the review rate. For vision, compare predicted image-level labels with source labels using precision, recall, F1 and exact-set match. Report JSON failures and abstentions. No real customer documents, dataset photographs or model weights are committed.')
add('Source-label agreement is not object-detection AP, calibrated insurance accuracy or proof of fraud. Historical artifact consistency does not independently prove the original notebook execution order.','SmallVC')

page(4,'Historical photo-model results')
m=vision['metrics']; d=m['damage_positive']; interval=m['damage_macro_f1_bootstrap_95']
table([['Measure','Recorded 4B/V5 final test'],['Image-level macro-F1',f'{d["macro_f1"]:.4f}; image-bootstrap 95% interval {interval[0]:.3f}-{interval[1]:.3f}'],
    ['Micro precision / recall / F1',f'{d["micro_precision"]:.3f} / {d["micro_recall"]:.3f} / {d["micro_f1"]:.3f}'],
    ['Exact label-set match',f'{d["exact_matches"]}/300 ({pct(d["exact_label_set_accuracy"])})'],
    ['Valid schema outputs','300/300'],['Visible-damage recall','282/300 (94%); 17 false no-damage outputs and 1 abstention'],
    ['Undamaged-image specificity','Not measured: no accepted negative controls']], [W*.43,W*.57])
table([['Damage label','Support','Precision','Recall','F1']]+[[name.replace('_',' '),row['support'],f'{row["precision"]:.3f}',f'{row["recall"]:.3f}',f'{row["f1"]:.3f}'] for name,row in d['per_class'].items()], [W*.30,W*.13,W*.19,W*.19,W*.19])
sub('Correct predictions, errors and false positives')
for key in ['correct_source_agreement','false_no_damage','extra_puncture_label']:
    e=examples[key][0]
    add(f'<b>{escape(e["sample_id"])}</b>: source labels {escape(", ".join(e["expected_labels"]))}; predicted {escape(", ".join(e["predicted_labels"]) or "no damage labels")}.','SmallVC')
add('Main weaknesses: 74 missed scratch labels, 30 missed broken-light labels and 54 extra puncture predictions. Sixteen of the seventeen false no-damage answers had self-confidence 1.0. Self-confidence therefore cannot authorize a claim.','SmallVC')

page(5,'Claim decisions and fraud-risk screening')
outcome=lambda c:'Covered; EUR 1550' if c['id'].endswith('001') else {'human_review':'Human review','fraud_review':'Fraud review'}.get(c['route'],'Not covered')
table([['Supplied case','Fresh live outcome','Clauses']]+[[c['id'],outcome(c),', '.join(c['clause_citations'])] for c in live['cases']], [W*.26,W*.48,W*.26])
lm=live['metrics']
add(f'Fresh official-case decision agreement: {pct(lm["decision_accuracy"])}. Routing agreement: {pct(lm["routing_accuracy"])}. Human-review rate, including fraud review: {pct(lm["human_review_rate"])}. All four had valid citations and zero model calls because their SVG fixtures are annotated illustrations. Three additional failure checks passed: missing repair evidence, invalid amount and unsupported policy wording.')
sub('How the risk index works')
add('Rules compare dates, declared and documented amounts, narrative/event consistency and available corroboration. The baseline is 0.05. An estimate before the incident adds 0.55; a material amount difference adds 0.55; narrative/event conflict adds 0.30; conflicting estimates add 0.20. The sum is capped at 0.95; the fraud-review threshold is 0.50. Weights are hand chosen and uncalibrated. Trusted synthetic region mismatches can add 0.30; real-photo findings require review.')
add('Case 003 declares EUR 9800 for a November 25 incident while the EUR 1850 estimate is dated November 18. The two documented contradictions support investigation. A score of 95/100 is an inconsistency index, not a 95% fraud probability.')
sub('Historical routing performance and false alerts')
a=previous['aggregate']; f=a['risk_review_confusion']
add(f'Across 55 authored cases, coverage-label agreement was {pct(a["decision_accuracy"])}, routing agreement {pct(a["routing_accuracy"])}, and review rate {pct(a["review_rate"])}. Full scenario assertions passed in {a["passed"]}/{a["total"]} cases. Fraud-review routing: {f["true_positive"]} true alerts, {f["false_positive"]} false alerts, {f["true_negative"]} true negatives and {f["false_negative"]} false negatives; precision {pct(a["risk_review_precision"])}, recall {pct(a["risk_review_recall"])} and F1 {pct(a["risk_review_f1"])}.')
add('The four false alerts are benign administrative date-error scenarios that the rules escalated to fraud review. They remain reported. Missing evidence alone does not imply fraud. No real-world confirmed-fraud accuracy is claimed.')

page(6,'Verification, latency and cost')
table([['Check','Recorded evidence'],['Remote build/core verification',f'GitHub run {ci["id"]}: {ci["conclusion"]}. Frontend build, core tests and supplied-case evaluator succeeded.'],
    ['Fresh live API check','All four official cases and three failure checks passed against the public Space.'],
    ['Browser integration checks','The deployed frontend was exercised with all four cases, policy/evidence tabs, citation navigation and mobile overflow checks. Earlier photo/PDF upload, JSON export, policy import and stale-result checks also passed.'],
    ['Historical image benchmark','Pinned 4B/V5 Colab test on 300 positive damage photos. No repeat final-test selection or training for release.']], [W*.32,W*.68])
link('Remote build and test run',ci['html_url'])
table([['Timing scope','Recorded duration'],['Fresh synthetic API server processing',f'Mean {lm["mean_server_latency_ms"]:.2f} ms for the four cases.'],
    ['Fresh client/queue/network round trip',f'Mean {lm["mean_roundtrip_ms"]:.2f} ms; includes request transport.'],
    ['Historical Colab T4 image inference',f'Mean {m["mean_latency_ms"]/1000:.2f} s; p95 {m["p95_latency_ms"]/1000:.2f} s.'],
    ['Earlier live real photo plus repair PDF','8.11 s server processing; one model call; human-review result.']], [W*.54,W*.46])
sub('Cost and system boundaries')
add('Recorded external model API charge: USD 0. Public pretrained weights run on free Colab or shared ZeroGPU. No paid API fallback is configured. This excludes infrastructure/compute cost and does not promise unlimited capacity. Cold starts, free visitor quotas and GPU queues can delay or interrupt inference.')
sub('Reproduction')
add('Clone BRANCH_rengar, install Node 22.16+ (Node 24 used in CI), then npm ci, npm run build, npm test and npm run evaluate. Python scripts/check_space.py reproduces the public demo checks without extra Python packages. Use the deployment README in the Space root; the application initializes CUDA weights at startup.')
add('The report generator reads the committed measurements and never reruns the model. A private team metadata file can supply final registration names/emails for a separate PDF export.','SmallVC')

page(7,'Limitations, improvements and delivery')
sub('Current limitations')
add('The supported policy is the organizer\'s normalized five-clause synthetic wording. Other contracts need human interpretation. General claim-form OCR and scanned-PDF OCR are absent. Repair extraction uses labelled amounts/dates and supports EUR. Real-photo region findings and model self-confidence are not calibrated for automatic payouts. Fraud scoring detects inconsistency and cannot establish intent. There is no independently adjudicated insurance/fraud test set or validated undamaged-photo specificity.')
sub('Challenges and improvements')
add('Challenges included invalid/fenced vision JSON, version conflicts in the Space runtime, GPU hosting limits and preserving traceability across model findings and claim rules. The adapter handles one complete JSON envelope, pins the working model revision, leaves the spaces dependency to the platform, and records inference failures as review evidence. The frontend policy-import response was corrected to structured JSON.')
add('Next improvements: reduce administrative-date false alerts; obtain independently adjudicated claims and trusted undamaged controls; measure calibration and false-positive tradeoffs; improve scratch/light recall and puncture precision on development data; add audited OCR and broader policy interpretation. A new unseen test set is required before further tuning claims. A trained fraud classifier should be considered only with matching labelled data and a comparison against this baseline.')
sub('Delivery state')
add('The merged source, build assets, README, supplied-case results, test evidence, demo walkthrough and this PDF are prepared in the team fork. The official branch is BRANCH_rengar; rengar is its integration alias. The existing Hugging Face demo is public. No push to the central repository or request for central write access is required.')
identity_note='Member identity/email placeholders must be completed before the PDF is delivered.' if placeholders else 'The registration table is complete. Deliver this PDF alongside the official source branch.'
add('Delivery target: December 11 at midnight, Moroccan time, following the organizer\'s latest delivery clarification. '+identity_note,'SmallVC')
sub('Sources and records')
for label,url in [('Organizer repository','https://github.com/BendaoudHamza/HackShield-Graduate-Hackathon-2026-Data-AI-Challenge'),
    ('VehiDE dataset source','https://www.kaggle.com/datasets/hendrichscullen/vehide-dataset-automatic-vehicle-damage-detection'),
    ('Qwen3-VL-4B model','https://huggingface.co/Qwen/Qwen3-VL-4B-Instruct')]: link(label,url)
add('Records: results/live-synthetic.json; results/ci-verification.json; results/previous-evaluation.json; results/previous-vision.json; results/vision-examples.json; results/previous-live-integration.json. Historical vision manifest SHA-256: 94df760f58ab47c4cf9a79b525d07b62106bcc4d7a26ec5fee576743a33b2f18. No dataset images or model weights are redistributed.','SmallVC')

destination=ROOT/args.output; destination.parent.mkdir(parents=True,exist_ok=True)
SimpleDocTemplate(str(destination),pagesize=(210*mm,297*mm),leftMargin=18*mm,rightMargin=18*mm,
    topMargin=18*mm,bottomMargin=23*mm,title='rengar - VeriClaim - HackShield E2 report',
    author=team['registered_team_name']).build(story,onFirstPage=footer,onLaterPages=footer)
print(destination)
