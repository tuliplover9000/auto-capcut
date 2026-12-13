"""kokoro_say.py - render text with Kokoro-82M (Apache-2.0, hexgrad/Kokoro-82M).

Run with the kokoro venv python (Python 3.11 + CPU torch):
  C:/Users/zhrui/Code/tools/kokoro-venv/Scripts/python.exe kokoro_say.py \
      --voice am_michael --speed 1.0 --text "Hello there." -o out.wav
  ... kokoro_say.py --list

Output: 24 kHz mono 16-bit wav. Weights (~330 MB) download from Hugging Face on
first use into ~/.cache/huggingface.
"""
import argparse
import sys
import warnings

warnings.filterwarnings("ignore")

SR = 24000
REPO = "hexgrad/Kokoro-82M"


def english_voices():
    from huggingface_hub import list_repo_files
    files = list_repo_files(REPO)
    names = sorted(f[len("voices/"):-3] for f in files
                   if f.startswith("voices/") and f.endswith(".pt"))
    # a* = American English, b* = British English
    return [n for n in names if n[:1] in ("a", "b")]


def main():
    ap = argparse.ArgumentParser(description="Kokoro-82M text-to-speech")
    ap.add_argument("--voice", default="am_michael")
    ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--text")
    ap.add_argument("--text-file", help="read text from a UTF-8 file instead")
    ap.add_argument("-o", "--out", default="out.wav")
    ap.add_argument("--list", action="store_true", help="list English voices")
    a = ap.parse_args()

    if a.list:
        for v in english_voices():
            accent = "US" if v[0] == "a" else "UK"
            sex = "male" if v[1] == "m" else "female"
            print(f"{v:14s} {accent} {sex}")
        return

    text = a.text
    if a.text_file:
        with open(a.text_file, encoding="utf-8") as f:
            text = f.read()
    if not text:
        ap.error("--text or --text-file is required")

    import numpy as np
    import soundfile as sf
    from kokoro import KPipeline

    lang = "b" if a.voice.startswith("b") else "a"
    pipe = KPipeline(lang_code=lang, repo_id=REPO)
    chunks = [audio.cpu().numpy() if hasattr(audio, "cpu") else np.asarray(audio)
              for _, _, audio in pipe(text, voice=a.voice, speed=a.speed,
                                      split_pattern=r"\n+")
              if audio is not None]
    if not chunks:
        sys.exit("no audio produced")
    wav = np.concatenate(chunks)
    sf.write(a.out, wav, SR, subtype="PCM_16")
    print(f"{a.out}  {len(wav) / SR:.2f}s  voice={a.voice} speed={a.speed}")


if __name__ == "__main__":
    main()
