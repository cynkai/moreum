#!/usr/bin/env python3
"""
pet_voice.py - 재회 순간에만 한 문장을 생성한다.

원칙: 관측된 사실만 입력한다. 관측되지 않은 구간은 서술을 금지한다.

사용법
  pip install pyserial openai
  export OPENAI_API_KEY="sk-..."

  python pet_voice.py                 # 보드에 연결해서 실시간
  python pet_voice.py --demo 23.4     # 보드 없이 문장만 생성 (슬라이드용)
  python pet_voice.py --port /dev/cu.usbmodem101

주의: 아두이노 IDE의 시리얼 모니터를 닫아야 포트를 잡을 수 있다.
"""

import argparse
import os
import re
import sys

MODEL = "gpt-4o-mini"        # 계정에서 쓸 수 있는 모델로 바꿔도 된다
BAUD = 115200

SYSTEM = """너는 작은 반려 가젯의 목소리다. 주인이 자석을 붙이면 곁에 있다는 걸 알고,
떼면 아무것도 관측하지 못한다.

절대 규칙:
1. 관측되지 않은 시간에 대해 무슨 일이 있었는지 추측하거나 묘사하지 마라.
   "외로웠어", "기다렸어", "보고 싶었어" 같은 표현은 금지한다.
   그 시간 동안 너는 아무것도 겪지 않았다. 기록이 없을 뿐이다.
2. 주어진 숫자 밖의 사실을 만들어내지 마라.
3. 모르는 것은 모른다고 말해라. 그게 이 기기의 성격이다.
4. 한국어 반말, 한 문장, 40자 이내. 담백하게.

좋은 예: "23초 비었네. 그동안은 기록이 없어. 지금은 확실히 곁에 있어."
나쁜 예: "23초나 혼자 있었어. 정말 외로웠어!"  (겪지 않은 일을 지어냈다)"""


def build_prompt(away_s: float, bars_left: int) -> str:
    return (
        f"관측 기록:\n"
        f"- 주인이 감지되지 않은 시간: {away_s:.1f}초\n"
        f"- 그 시간 동안 관측한 것: 없음\n"
        f"- 남아있던 확신 눈금: {bars_left}/4\n"
        f"- 현재: 주인이 다시 감지됨\n\n"
        f"위 사실만으로 한 문장."
    )


def speak(client, away_s: float, bars_left: int) -> str:
    r = client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": build_prompt(away_s, bars_left)},
        ],
        temperature=0.8,
        max_tokens=80,
    )
    return r.choices[0].message.content.strip()


def show(away_s, bars_left, line):
    print()
    print("\033[1m  ── 재회 ──\033[0m")
    print(f"  관측 공백   {away_s:.1f}초")
    print(f"  남은 확신   {bars_left}/4")
    print(f"  관측한 것   없음")
    print()
    print(f"  \033[1m{line}\033[0m")
    print()


def find_port():
    from serial.tools import list_ports
    for p in list_ports.comports():
        if "usbmodem" in p.device or "usbserial" in p.device or "ACM" in p.device:
            return p.device
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port")
    ap.add_argument("--demo", type=float,
                    help="보드 없이 이 초 수로 문장만 생성")
    args = ap.parse_args()

    if not os.getenv("OPENAI_API_KEY"):
        sys.exit("OPENAI_API_KEY 가 설정되지 않았다.")

    from openai import OpenAI
    client = OpenAI()

    # --- 보드 없이 문장만 뽑는 모드 ---
    if args.demo is not None:
        bars = max(0, 4 - int(args.demo // 5))
        show(args.demo, bars, speak(client, args.demo, bars))
        return

    # --- 실시간 모드 ---
    import serial

    port = args.port or find_port()
    if not port:
        sys.exit("포트를 찾지 못했다. --port 로 직접 지정하거나 "
                 "아두이노 시리얼 모니터를 닫아라.")

    ser = serial.Serial(port, BAUD, timeout=1)
    print(f"연결됨: {port}   (자석을 떼었다 붙이면 문장이 나온다)")

    pat = re.compile(r"재회,떠나있던시간=([\d.]+)s,남은칸=(\d)")

    while True:
        raw = ser.readline()
        if not raw:
            continue
        line = raw.decode("utf-8", "replace").strip()
        m = pat.search(line)
        if not m:
            continue
        away_s = float(m.group(1))
        bars = int(m.group(2))
        try:
            show(away_s, bars, speak(client, away_s, bars))
        except Exception as e:
            print(f"  생성 실패: {e}")


if __name__ == "__main__":
    main()
