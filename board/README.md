# 모른다고 말하는 다마고찌 (보드 버전)

> 브라우저 탭에 사는 다음 버전은 [위 폴더](../README.ko.md)에 있다. 이 폴더는 해커톤 기록이다.

> **English:** A Tamagotchi that says "I don't know". TOYTHON 2026 (Physical AI hackathon) entry on a NUCODE NU40 DK board with a Hall sensor.
> While the magnet (the owner) is away, the device observes nothing and claims nothing about that time; four "confidence" LEDs simply run out.
> On reunion, `pet_voice.py` asks an LLM for one sentence built only from what was observed. Kept as an archived record.

TOYTHON 2026 (Physical AI 해커톤) 출품작. NUCODE NU40 DK + 홀 센서.
해커톤 당일에 낸 버전은 git 태그 [`hackathon-submission`](https://github.com/cynkai/toython-2026/tree/hackathon-submission)으로 남겨 두었다(README는 그 뒤에 추가했다).

다마고찌는 보통 주인이 보지 않는 동안 배가 고파지고 외로워진다. 이 기기는 그렇게 하지 않는다.
자석이 떨어져 있는 동안 기기는 아무것도 관측하지 못하고, 관측하지 못한 구간에 대해서는 어떤 서술도 하지 않는다.

남은 것은 확신의 눈금 4칸뿐이다. 시간이 지나면 눈금이 줄어들지만, 그건 무슨 일이 있었다는 뜻이 아니라 기록이 없다는 뜻이다.

## 동작

| 상태 | 동작 |
|---|---|
| 자석 밀착 | LED 4칸 전부 켜짐 (정지) |
| 자석 이탈 | 5초마다 한 칸씩 꺼짐. 꺼지는 순간 짧게 깜빡여 시점을 알림 |
| 20초 경과 | 전부 꺼짐 |
| 재회 | 4칸이 3번 깜빡인 뒤 전부 켜짐으로 복귀 |

재회 시점에 공백 시간과 남아 있던 눈금을 시리얼로 출력한다.

```
12345,재회,떠나있던시간=23.4s,남은칸=0
```

## 구성

- `pet_epistemic_v5.ino` — NU40 DK 펌웨어. 홀 센서 읽기, 디바운스, 눈금 카운트다운, LED 출력
- `pet_voice.py` — 시리얼에서 재회 이벤트를 받아 LLM으로 한 문장을 생성

## 문장 생성 규칙

`pet_voice.py`의 시스템 프롬프트는 다음을 금지한다.

1. 관측되지 않은 시간에 무슨 일이 있었는지 추측하거나 묘사하는 것
   ("외로웠어", "기다렸어", "보고 싶었어" 등)
2. 주어진 숫자 밖의 사실을 만들어내는 것
3. 모르는 것을 안다고 말하는 것

입력은 관측된 값 두 개뿐이다. 감지되지 않은 시간, 남아 있던 눈금.

```
좋은 예: "23초 비었네. 그동안은 기록이 없어. 지금은 확실히 곁에 있어."
나쁜 예: "23초나 혼자 있었어. 정말 외로웠어!"
```

## 배선

| 센서 | 보드 |
|---|---|
| GND | GND |
| + | VMOD |
| AO | P0.31 (A7) |

보드에 납땜을 하지 않아 점퍼선이 진동에 쉽게 빠진다. 테스트 중에는 테이프로 고정했다.

## 실행

```bash
# 펌웨어: 아두이노 IDE로 pet_epistemic_v5.ino 업로드

pip install -r requirements.txt
export OPENAI_API_KEY="sk-..."

python pet_voice.py                    # 보드 연결, 실시간
python pet_voice.py --demo 23.4        # 보드 없이 문장만 생성
python pet_voice.py --port /dev/cu.usbmodem101
```

포트를 잡으려면 아두이노 IDE의 시리얼 모니터를 닫아야 한다.

## 현재 상태

- 펌웨어 단독 동작(센서 → 눈금 → LED) 확인
- `pet_voice.py`의 실시간 연동은 해커톤 현장에서 검증하지 못했다
- 주요 상수(`TH_KNOWN`, `STEP_MS`)는 현장에서 임의로 잡은 값이며 튜닝하지 않았다
- 시연·발표까지 가지 못했다
- 2026-10-04, 보드 없이 `--demo` 모드로 문장 생성을 검증했다(gpt-4o-mini, 공백 3.2·7.5·12·23.4·61초 × 3회 = 15문장).
  - 규칙은 15/15 지켰다. 금지 표현("외로", "기다렸", "보고 싶" 등) 0회, 입력에 없는 숫자 0회, 40자 초과 0회.
  - 하지만 15문장 중 14문장이 시스템 프롬프트의 좋은 예를 숫자만 바꿔 그대로 썼다
    (예: "61초 비었네. 그동안은 기록이 없어. 지금은 확실히 곁에 있어."). 지금 형태에서는 LLM이 고정 문장 템플릿과 거의 다르지 않다.
- 펌웨어는 보드가 없어 다시 검증하지 못했다.

## 튜닝

| 상수 | 기본값 | 의미 |
|---|---|---|
| `TH_KNOWN` | 60 | 밀착으로 인정할 기준선 대비 변화량 |
| `HOLD_MS` | 250 | 채터링 방지 유지 시간 |
| `STEP_MS` | 5000 | 눈금 한 칸이 줄어드는 간격 |
| `BARS` | 4 | 전체 눈금 수 |

부팅 시 64회 샘플링으로 기준선을 잡는다. 자석을 떼어 놓은 상태에서 전원을 넣어야 한다.

## 라이선스

[MIT](../LICENSE)
