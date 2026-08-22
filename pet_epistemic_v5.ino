/*
 * 모른다고 말하는 다마고찌 v5 - NU40 DK
 *
 * 동작:
 *   자석 밀착      -> LED 4개 전부 켜짐 (정지)
 *   자석 치움      -> 5초마다 한 칸씩 꺼짐. 20초 후 전부 꺼짐.
 *                     꺼지는 순간 짧게 한 번 깜빡여서 그 시점을 알림.
 *   다시 밀착      -> 4개가 3번 깜빡인 뒤 ("왜 이제 왔어") 전부 켜짐으로 복귀
 *
 * 배선: 센서 GND->GND, 센서 +->VMOD, 센서 AO->P0.31
 */

#include <Adafruit_TinyUSB.h>

#define HALL_PIN A7

const int TH_KNOWN = 60;              // 이 이상이면 밀착으로 인정
const unsigned long HOLD_MS = 250;    // 흔들림 방지

const unsigned long STEP_MS   = 5000; // 한 칸 꺼지는 간격
const int           BARS      = 4;

const int           GREET_REPS    = 3;    // 재회 시 깜빡임 횟수
const unsigned long GREET_UNIT_MS = 320;  // 한 번의 길이 (빠르게)

const unsigned long TICK_FLASH_MS = 220;  // 한 칸 꺼질 때 알림 깜빡임

int baseline = 2028;

bool attached = false;                // 지금 자석이 붙어 있는가
bool candidate = false;
unsigned long candidateSince = 0;

unsigned long awaySince = 0;          // 떨어진 시각
int bars = BARS;                      // 남은 칸 수
int lastBars = BARS;

bool greeting = false;
unsigned long greetStart = 0;

bool ticking = false;                 // 칸이 막 줄어든 직후 알림
unsigned long tickStart = 0;

const uint8_t LEDS[] = { PIN_LED1, PIN_LED2, PIN_LED3, PIN_LED4 };
const size_t LED_N = 4;

void ledWrite(size_t i, bool on) {
  digitalWrite(LEDS[i], on ? !LED_STATE_ON : LED_STATE_ON);
}

void ledsUpTo(int n, bool on) {
  for (size_t i = 0; i < LED_N; i++) ledWrite(i, on && ((int)i < n));
}

void calibrate() {
  long sum = 0;
  for (int i = 0; i < 64; i++) { sum += analogRead(HALL_PIN); delay(5); }
  baseline = (int)(sum / 64);
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  for (size_t i = 0; i < LED_N; i++) pinMode(LEDS[i], OUTPUT);
  ledsUpTo(0, false);
  delay(300);
  calibrate();
  Serial.print("# baseline=");
  Serial.println(baseline);
}

void loop() {
  unsigned long now = millis();

  // ---------- 센서 읽기 ----------
  int raw = analogRead(HALL_PIN);
  int delta = raw - baseline;
  if (delta < 0) delta = -delta;

  bool want = (delta >= TH_KNOWN);

  if (want != candidate) { candidate = want; candidateSince = now; }

  if (candidate != attached && (now - candidateSince) >= HOLD_MS) {
    attached = candidate;

    if (attached) {
      // ---- 재회 ----
      unsigned long away = now - awaySince;
      Serial.print(now);
      Serial.print(",재회,떠나있던시간=");
      Serial.print(away / 1000); Serial.print(".");
      Serial.print((away % 1000) / 100);
      Serial.print("s,남은칸=");
      Serial.println(bars);

      greeting = true;
      greetStart = now;
      ticking = false;

    } else {
      // ---- 떠남 ----
      awaySince = now;
      bars = BARS;
      lastBars = BARS;
      Serial.print(now);
      Serial.println(",떠남,카운트다운 시작");
    }
  }

  // ---------- 떨어져 있는 동안 칸 감소 ----------
  if (!attached) {
    unsigned long away = now - awaySince;
    int steps = away / STEP_MS;
    bars = BARS - steps;
    if (bars < 0) bars = 0;

    if (bars != lastBars) {
      lastBars = bars;
      ticking = true;
      tickStart = now;
      Serial.print(now);
      Serial.print(",칸 감소 -> ");
      Serial.print(bars);
      Serial.println("/4");
    }
  }

  // ---------- LED ----------
  if (greeting) {
    unsigned long t = now - greetStart;
    if (t >= (unsigned long)GREET_REPS * GREET_UNIT_MS) {
      greeting = false;
      bars = BARS;
      lastBars = BARS;
      ledsUpTo(BARS, true);
    } else {
      ledsUpTo(BARS, (t % GREET_UNIT_MS) < 160);
    }

  } else if (attached) {
    ledsUpTo(BARS, true);                 // 4개 전부 켜짐. 정지.

  } else {
    if (ticking && (now - tickStart) < TICK_FLASH_MS) {
      // 방금 한 칸 줄었음을 알리는 짧은 깜빡임
      ledsUpTo(bars + 1, ((now - tickStart) / 70) % 2 == 0);
    } else {
      ticking = false;
      ledsUpTo(bars, true);               // 남은 칸만 조용히 켜짐
    }
  }

  delay(10);
}
