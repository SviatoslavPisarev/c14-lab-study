"""Step 1b: check caption timing against the recording, and correct it.

voice.mjs guesses where each phrase starts. This script finds the real start by aligning the script
to the audio with PocketSphinx (pip install pocketsphinx, BSD licence, works offline).
Usage: python align.py [--write] [4.1 4.2 ...]
"""
import json, os, re, subprocess, sys
from pocketsphinx import Decoder

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE = os.path.join(HERE, 'build', 'voice')
TOLERANCE = 0.12  # seconds; smaller differences are not visible
WORDS = {  # pronunciations missing from the built-in dictionary
    'pyrophoric': 'P AY R OW F AO R IH K', 'pyrophorics': 'P AY R OW F AO R IH K S', 'oxidizers': 'AA K S AH D AY Z ER Z',
    'peroxides': 'P ER AA K S AY D Z', 'detonable': 'D EH T AH N AH B AH L', 'guncotton': 'G AH N K AA T AH N',
    'eigh': 'EY',  # the letter A, spelled so that the voice does not read it as "uh"
    'uncleaned': 'AH N K L IY N D', 'noncombustible': 'N AA N K AH M B AH S T AH B AH L', 'combustible': 'K AH M B AH S T AH B AH L',
    'picric': 'P IH K R IH K', 'flammables': 'F L AE M AH B AH L Z', 'standpipe': 'S T AE N D P AY P', 'formers': 'F AO R M ER Z',
    'yooz': 'Y UW Z', 'cloze': 'K L OW Z',  # the verbs use and close, spelled so that the voice does not say the noun and "nearby"
    'fdny': 'EH F D IY EH N W AY', "booklet's": 'B UH K L AH T S',
    'notarized': 'N OW T ER AY Z D',
    'picrates': 'P IH K R EY T S', 'reactives': 'R IY AE K T IH V Z', 'footnotes': 'F UH T N OW T S',
}
write = '--write' in sys.argv
ids = [a for a in sys.argv[1:] if not a.startswith('--')] or sorted(f[:-5] for f in os.listdir(VOICE) if f.endswith('.json'))
dec = Decoder(samprate=16000, loglevel='FATAL')
words = lambda s: re.sub(r"[^a-z' ]", ' ', s.lower().replace('c-14', 'c fourteen').replace('c-91', 'c ninety one').replace('-', ' ')).split()
failed = moved = total = 0

for vid in ids:
    path = os.path.join(VOICE, vid + '.json')
    data = json.load(open(path, encoding='utf8'))
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(VOICE, vid + '.wav'), '-ar', '16000', '-ac', '1', '-f', 's16le', '-'], capture_output=True, check=True).stdout
    for scene in data['scenes']:
        for line in scene['lines']:
            said, owner = [], []
            for i, phrase in enumerate(line['phrases']):
                for w in words(phrase['say']):
                    if dec.lookup_word(w) is None:
                        if w not in WORDS: sys.exit(f'{vid}: add a pronunciation for "{w}"')
                        dec.add_word(w, WORDS[w], True)
                    said.append(w); owner.append(i)
            first = max(int((line['start'] - 0.1) * 16000), 0)
            dec.set_align_text(' '.join(said)); dec.start_utt()
            dec.process_raw(pcm[first * 2:int((line['end'] + 0.3) * 16000) * 2], full_utt=True); dec.end_utt()
            segs = [s for s in dec.seg() if not s.word.startswith(('<', '[', '('))]
            got = [re.sub(r'\(\d+\)$', '', s.word) for s in segs]
            if got != said[:len(got)] or len(said) - len(got) > 1:  # a short last word may be cut off
                failed += 1; print(vid, scene['id'], 'NOT ALIGNED', ' '.join(said), '| got', ' '.join(got)); continue
            for i, phrase in enumerate(line['phrases']):
                total += 1
                if i == 0: continue  # the first phrase starts with the line itself
                real = first / 16000 + segs[owner.index(i)].start_frame / 100
                if abs(real - phrase['start']) > TOLERANCE:
                    moved += 1; print(f"{vid} {scene['id']:9} {phrase['start']:6.2f} -> {real:6.2f}  {phrase['cap']}")
                    phrase['start'] = line['phrases'][i - 1]['end'] = round(real, 3)
    if write: json.dump(data, open(path, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
print(f'{total} phrases checked, {moved} off by more than {TOLERANCE}s' + (' and corrected' if write else '') + f', {failed} lines not aligned')
sys.exit(1 if failed or (moved and not write) else 0)
