# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["kokoro-onnx==0.6.1", "imageio-ffmpeg==0.6.0"]
# ///
"""Makes every sound of the office: the voices with Kokoro, and the effects and the music from plain waves, without samples.

Needs kokoro-v1.0.onnx and voices-v1.0.bin from https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1
Run: uv run scripts/make-sound.py <folder with those two files>
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from kokoro_onnx import Kokoro

out = Path(__file__).resolve().parent.parent / 'src' / 'night' / 'sound'
rate = 44100
rng = np.random.default_rng(7)

# Who speaks. Everybody else in the captions is the narrator.
narrator = 'af_heart'
people = {'build-1': 'am_puck', 'release-0': 'bf_emma', 'developers-1': 'am_michael', 'operations-0': 'bm_george', 'security-0': 'af_bella'}
pace = {narrator: 1.06, 'am_puck': 1.2}
# How the voice has to read what the caption says
said_as = [
    # Numbers and names that are only shown
    (r': (pull request #\d+|ci-workflows|Rekor)', ''), (r'^\w+: “', ''), ('[“”]', ''), ('’', "'"), ('…', '...'), ('Trivy', 'Trivvy'), ('Syft', 'Sift'), ('cosign', 'Co-sign'), ('Kargo', 'Cargo'), ('Kyverno', 'Kye-verno'), ('Argo CD', 'Argo C D'),
    ('ECR', 'E C R'), ('AWS', 'A W S'), ('SBOMs', 'ess-boms'), ('ci-workflows', 'C I workflows'), ('release-health', 'release health'), ('test-traffic', 'test traffic'), ('tiny-parser', 'tiny parser'),
    (r'v?(\d+)\.(\d+)\.(\d+)', r'\1 point \2 point \3'), ('#', 'number '), (r' %', ' percent'),
]


def spoken():
    """Every caption of every story: who says it, how, and the seconds it has until the next one"""
    root = Path(__file__).resolve().parent
    lines = {}
    for line in json.loads(subprocess.run(['node', str(root / 'list-lines.mjs')], cwd=root.parent, check=True, capture_output=True, text=True).stdout):
        caption, room = line['text'], line['room']
        if not re.search(r'\w', caption):
            continue
        said = caption
        for old, new in said_as:
            said = re.sub(old, new, said)
        voice = 'am_onyx' if caption.startswith('Kyverno: ') else people.get(line['by'], narrator)
        lines[caption] = (voice, said, min(room, lines[caption][2]) if caption in lines else room)
    return lines


def loudness(sound):
    """The level of the parts that can be heard, so a pause does not make a line louder"""
    size = max(len(sound) // 200, 1)
    power = np.array([np.mean(part ** 2) for part in np.array_split(sound, max(len(sound) // size, 1))])
    return np.sqrt(np.mean(power[power > power.max() * 0.01]))


def save(name, sound, sample_rate, level, bits):
    """`level` is the loudness in decibels. Peaks that would be too loud are pressed softly."""
    sound = sound / loudness(sound) * 10 ** (level / 20)
    sound = np.where(np.abs(sound) > 0.6, np.sign(sound) * (0.6 + 0.35 * np.tanh((np.abs(sound) - 0.6) / 0.35)), sound)
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-v', 'error', '-f', 'f32le', '-ar', str(sample_rate), '-ac', '1', '-i', '-', '-b:a', f'{bits}k', '-map_metadata', '-1', '-fflags', '+bitexact', str(out / f'{name}.mp3')], input=sound.astype(np.float32).tobytes(), check=True)


def breath(sound, sample_rate, longest=0.17):
    """The same line, but no pause in it is longer than `longest` seconds"""
    size = sample_rate // 100
    parts = np.split(sound, range(size, len(sound), size))
    kept, still = [], 0
    for part in parts:
        still = still + 1 if np.abs(part).max() < 0.012 else 0
        if still <= longest * 100:
            kept.append(part)
    return np.concatenate(kept)


def voices(folder):
    kokoro = Kokoro(str(folder / 'kokoro-v1.0.onnx'), str(folder / 'voices-v1.0.bin'))
    clips = {}
    for old in out.glob('say-*.mp3'):
        old.unlink()
    for caption, (voice, said, room) in spoken().items():
        speed = pace.get(voice, 1.0)
        for _ in range(16):
            sound, sample_rate = kokoro.create(said, voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us')
            heard = np.flatnonzero(np.abs(sound) > 0.006)
            sound = breath(sound[max(heard[0] - sample_rate // 16, 0):heard[-1] + sample_rate // 10], sample_rate)
            # A little faster where the next line comes early
            if len(sound) / sample_rate < room - 0.06:
                break
            speed = min(speed * 1.03, 1.9)
        fade = sample_rate // 50
        sound[-fade:] *= np.linspace(1, 0, fade)
        name = 'say-' + re.sub(r'[^a-z]+', '-', caption.lower()).strip('-')[:40].strip('-')
        assert all(name != clip['file'] for clip in clips.values()), name
        save(name, sound, sample_rate, -18, 48)
        # How far the mouth is open, twenty times a second, from 0 to 9
        steps = np.array([np.sqrt(np.mean(part ** 2)) for part in np.split(sound, range(sample_rate // 20, len(sound), sample_rate // 20))])
        clips[caption] = {'file': name, 'seconds': round(len(sound) / sample_rate, 2), 'mouth': ''.join(str(int(step)) for step in np.clip(steps / np.percentile(steps, 90) * 9, 0, 9))}
        print(f'{name}: {clips[caption]["seconds"]} s of {room}, speed {speed:.2f}{" TOO FAST" if speed > 1.4 else ""}')
    (out / 'clips.json').write_text(json.dumps(clips, ensure_ascii=False, indent=2) + '\n')


def times(seconds):
    return np.arange(int(seconds * rate)) / rate


def noise(t, cutoff):
    """Noise without what is above `cutoff`, in hertz, which may change over time"""
    cutoff = np.broadcast_to(cutoff, t.shape)
    result, last = np.empty(len(t)), 0.0
    for index, (value, share) in enumerate(zip(rng.uniform(-1, 1, len(t)), 1 - np.exp(-2 * np.pi * cutoff / rate))):
        last += share * (value - last)
        result[index] = last
    return result


def sine(frequency, t):
    return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(frequency, t.shape)) / rate)


def after(seconds, sound, total):
    """`sound`, but later, in `total` seconds"""
    result = np.zeros(int(total * rate))
    start = int(seconds * rate)
    part = sound[:len(result) - start]
    result[start:start + len(part)] = part
    return result


def whoosh(seconds, high):
    t = times(seconds)
    share = t / seconds
    return noise(t, 300 + high * np.sin(np.pi * share) ** 2) * np.sin(np.pi * share) ** 1.5


def knock(low, seconds, bright):
    """Something heavy that lands: a low body, and the short noise of the touch"""
    t = times(seconds)
    return sine(low * (1 + 1.6 * np.exp(-t * 22)), t) * np.exp(-t * 14) + 0.7 * noise(t, bright * np.exp(-t * 22) + 150) * np.exp(-t * 28)


def bell(frequency, seconds, decay):
    t = times(seconds)
    return (sine(frequency, t) + 0.3 * sine(frequency * 2, t) + 0.1 * sine(frequency * 3, t)) * np.exp(-t * decay) * np.minimum(t / 0.004, 1)


def key():
    t = times(0.05)
    return (noise(t, 3800) + 0.25 * sine(rng.uniform(1500, 2100), t)) * np.exp(-t * rng.uniform(110, 160)) * rng.uniform(0.5, 1)


def typing():
    total = 1.45
    result, now = np.zeros(int(total * rate)), 0.0
    while now < total - 0.1:
        result += after(now, key(), total)
        now += rng.uniform(0.065, 0.14)
    return result


def scan():
    t = times(1.45)
    hum = sine(210 + 260 * t / 1.45, t) * 0.22 * np.sin(np.pi * t / 1.45) ** 0.6
    return hum + after(1.24, bell(1318.5, 0.2, 16), 1.45)


def stamp():
    """The press, its ring, and a little wood"""
    return after(0, knock(74, 0.6, 2600), 0.9) + 0.16 * after(0.02, bell(622.3, 0.8, 7), 0.9) + 0.35 * after(0.012, knock(190, 0.2, 5000), 0.9)


def clap():
    t = times(0.22)
    return noise(t, 5200) * (np.exp(-t * 60) + 0.7 * np.where(t > 0.011, np.exp(-(t - 0.011) * 45), 0))


def press():
    return after(0, knock(120, 0.25, 4200), 0.45) + 0.12 * after(0.03, bell(880, 0.4, 12), 0.45)


def squeak():
    """The rubber duck"""
    t = times(0.26)
    return sine(900 + 700 * np.sin(np.pi * t / 0.26), t) * np.sin(np.pi * t / 0.26) + 0.3 * noise(t, 6000) * np.sin(np.pi * t / 0.26)


def buzz():
    """The gate says no, twice"""
    t = times(0.62)
    wave = sum(sine(f * n, t) / n for f in (98, 103.8) for n in (1, 3, 5, 7))
    return wave * ((t < 0.2) | (t > 0.29)) * np.minimum((0.62 - t) / 0.05, 1)


def passes():
    """The gate opens: two notes up"""
    return after(0, bell(659.3, 0.6, 7), 0.8) + after(0.12, bell(987.8, 0.65, 6), 0.8)


def alarm():
    """Three calls that fall, soft enough to be heard again and again"""
    total = 1.5
    call = lambda: sine(np.linspace(830, 620, int(0.32 * rate)), times(0.32)) * np.sin(np.pi * times(0.32) / 0.32) ** 0.5
    return sum(after(index * 0.45, call() + 0.25 * bell(622, 0.32, 6), total) for index in range(3))


def cheer():
    """A small team is glad: four notes up, and some hands"""
    total = 1.7
    notes = sum(after(index * 0.09, bell(f, 1.1, 4), total) for index, f in enumerate((523.3, 659.3, 784, 1046.5)))
    return notes + sum(after(0.25 + rng.uniform(0, 1.0), clap() * rng.uniform(0.25, 0.6), total) for _ in range(16))


effects = {
    'press': (press, -21), 'squeak': (squeak, -29), 'buzz': (buzz, -24), 'pass': (passes, -26), 'alarm': (alarm, -25), 'cheer': (cheer, -23),
    'whoosh': (lambda: whoosh(0.7, 3600), -26), 'card': (lambda: whoosh(0.95, 7200), -29), 'paper': (lambda: whoosh(0.4, 8500), -30),
    'thud': (lambda: knock(58, 0.5, 1900), -19), 'stamp': (stamp, -17), 'shelf': (lambda: knock(92, 0.35, 1500), -23),
    'scan': (scan, -28), 'found': (lambda: bell(740, 0.35, 11), -27), 'typing': (typing, -30), 'label': (lambda: bell(1046.5, 0.5, 9) + after(0, knock(240, 0.2, 5000), 0.5), -25), 'clap': (clap, -23),
}


# The chords of each mood, as numbers of notes, and when the melody plays which of them
moods = {
    'calm': ([(57, 60, 64, 67), (53, 57, 60, 64), (48, 55, 59, 64), (55, 59, 62, 64)], [(0.6, 2), (1.8, 3), (3.0, 1), (4.8, 2), (6.0, 0)]),
    'tense': ([(57, 60, 63, 66), (56, 59, 62, 65), (57, 60, 63, 66), (58, 61, 64, 67)], [(beat / 2, beat % 2) for beat in range(16)]),
    'warm': ([(53, 57, 60, 64), (55, 59, 62, 67), (57, 60, 64, 67), (48, 55, 60, 64)], [(0.5, 0), (1.5, 1), (2.5, 2), (3.5, 3), (5.0, 2), (6.5, 3)]),
}


def music(chords, melody):
    """32 seconds that go on without a seam: soft chords, a low note and a melody"""
    music_rate, chord_seconds = 32000, 8
    total = 4 * chord_seconds
    result = np.zeros(total * music_rate)
    note = lambda number: 440 * 2 ** ((number - 69) / 12)

    def add(start, seconds, make):
        t = np.arange(int(seconds * music_rate)) / music_rate
        result[(int(start * music_rate) + np.arange(len(t))) % len(result)] += make(t)

    def swell(t, seconds, rise, fall):
        return np.sin(np.pi / 2 * np.clip(t / rise, 0, 1)) ** 2 * np.sin(np.pi / 2 * np.clip((seconds - t) / fall, 0, 1)) ** 2

    for index, chord in enumerate(chords):
        start, seconds = index * chord_seconds, chord_seconds + 2.5
        for number in chord:
            f = note(number)
            add(start, seconds, lambda t: 0.07 * swell(t, seconds, 2.4, 2.4) * (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.003 * t) + 0.22 * np.sin(4 * np.pi * f * t)))
        low = note(chord[0] - 12)
        add(start, seconds, lambda t: 0.1 * swell(t, seconds, 0.8, 2) * (np.sin(2 * np.pi * low * t) + 0.3 * np.sin(4 * np.pi * low * t)))
        for beat, step in melody:
            f = note(chord[step] + 12)
            add(start + beat, 2.2, lambda t: 0.05 * np.exp(-t * 2.6) * np.minimum(t / 0.008, 1) * (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)))
    # One second more than the loop, because a browser may cut a little from either end of the file
    return np.concatenate([result, result[:music_rate]]), music_rate


if __name__ == '__main__':
    out.mkdir(exist_ok=True)
    voices(Path(sys.argv[1]))
    for name, (make, level) in effects.items():
        save(name, make(), rate, level, 64)
    # As loud as the voices. The page plays it 20 decibels lower.
    for mood, parts in moods.items():
        save(mood, *music(*parts), -18, 48)
