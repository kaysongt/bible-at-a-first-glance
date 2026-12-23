"""Combine recorded verse WAVs into seekable chapters and export their cue points."""
import json
import pathlib
import subprocess
import sys
import wave

root = pathlib.Path(__file__).resolve().parent.parent
recordings = pathlib.Path(sys.argv[1])
output = root / "dist"
(output / "media").mkdir(exist_ok=True)
passages = json.loads((root / "content/passages.json").read_text(encoding="utf-8"))

for passage in passages:
    chapter = recordings / (passage["id"] + ".wav")
    starts = []
    frames = 0
    with wave.open(str(chapter), "wb") as combined:
        for index in range(len(passage["verses"])):
            with wave.open(str(recordings / f"{passage['id']}-{index}.wav")) as verse:
                if index == 0:
                    combined.setparams(verse.getparams())
                rate = verse.getframerate()
                starts.append(round(frames / rate, 4))
                combined.writeframes(verse.readframes(verse.getnframes()))
                silence = round(rate * 0.16)
                combined.writeframes(bytes(silence * verse.getsampwidth() * verse.getnchannels()))
                frames += verse.getnframes() + silence
    track = output / "media" / (passage["id"] + ".mp3")
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(chapter),
                    "-codec:a", "libmp3lame", "-b:a", "80k", str(track)], check=True)
    passage.update(starts=starts, duration=round(frames / rate, 4))

(output / "passages.js").write_text("const PASSAGES = " +
    json.dumps(passages, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
