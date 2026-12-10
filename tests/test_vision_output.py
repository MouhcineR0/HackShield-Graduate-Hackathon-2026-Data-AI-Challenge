import json
import unittest
from vision import parse_output


class VisionOutputTests(unittest.TestCase):
    def setUp(self):
        self.finding=dict(damage_visible=True,regions=['front'],damage_types=['dent'],
            description='Visible dent on the hood.',confidence=.9,quality='usable')

    def test_plain_and_single_fenced_json(self):
        text=json.dumps(self.finding)
        self.assertEqual(parse_output(text)['damage_types'],['dent'])
        self.assertEqual(parse_output('```json\n'+text+'\n```')['normalization'],'single-json-fence-v1')

    def test_truncation_commentary_and_contradictions_fail(self):
        text=json.dumps(self.finding)
        for output,truncated in [(text,True),('Here is the result: '+text,False),(text[:-1],False)]:
            with self.assertRaises(ValueError): parse_output(output,truncated)
        self.finding['damage_visible']=False
        with self.assertRaises(ValueError): parse_output(json.dumps(self.finding))


if __name__=='__main__': unittest.main()
