#include <Wire.h>
#include <Keypad.h>
#include <hd44780.h>
#include <hd44780ioClass/hd44780_I2Cexp.h>
#include <Servo.h>
#include <string.h>
#include <stdlib.h>

hd44780_I2Cexp lcd;
Servo lockServo;

// Pin Connections
const byte GREEN_LED = 9;
const byte SERVO_PIN = 10;
const byte RED_LED = 11;
const byte BUZZER_PIN = 12;

// Servo Angles
const byte SERVO_CLOSED_ANGLE = 30;
const byte SERVO_OPEN_ANGLE = 120;

// Password
const char PASSWORD[] = "1234";

// Keypad Configuration
const byte ROWS = 4;
const byte COLS = 3;

char keys[ROWS][COLS] = {
  {'1', '2', '3'},
  {'4', '5', '6'},
  {'7', '8', '9'},
  {'*', '0', '#'}
};

byte rowPins[ROWS] = {2, 3, 4, 5};
byte colPins[COLS] = {6, 7, 8};

Keypad keypad = Keypad(
  makeKeymap(keys),
  rowPins, colPins, ROWS, COLS
);

// System States
enum SystemState {
  MENU_STATE,
  FIRST_STATE,
  OPERATOR_STATE,
  SECOND_STATE,
  RESULT_STATE,
  LOCK_STATE
};

SystemState state = MENU_STATE;

char entry[7] = "";
byte count = 0;

float firstNumber = 0;
char operation = '+';

// Clear Input
void clearEntry() {
  count = 0;
  entry[0] = '\0';
}

// LCD Display
void show(const char* line1, const char* line2) {
  lcd.clear();

  lcd.setCursor(0, 0);
  lcd.print(line1);

  lcd.setCursor(0, 1);
  lcd.print(line2);
}

// Main Menu
void menu() {

  state = MENU_STATE;

  clearEntry();

  digitalWrite(GREEN_LED, LOW);
  digitalWrite(RED_LED, LOW);

  noTone(BUZZER_PIN);

  lockServo.write(SERVO_CLOSED_ANGLE);

  show("1.Calculator", "2.Password Lock");
}

// Start Calculator
void startCalculator() {

  state = FIRST_STATE;

  clearEntry();

  show("First number:", "# to confirm");
}

// Start Password Lock
void startLock() {

  state = LOCK_STATE;

  clearEntry();

  show("Enter password:", "# to confirm");
}

// Add Input Digit
bool addDigit(char key, byte limit) {

  if (count >= limit) {
    return false;
  }

  entry[count++] = key;
  entry[count] = '\0';

  return true;
}

// Display Input
void showEntry(bool hidden) {

  lcd.setCursor(0, 1);
  lcd.print("                ");

  lcd.setCursor(0, 1);

  for (byte i = 0; i < count; i++) {
    lcd.print(hidden ? '*' : entry[i]);
  }
}

// Calculator Operations
void calculate() {

  float secondNumber = atof(entry);
  float result = 0;

  state = RESULT_STATE;

  if (operation == '/' && secondNumber == 0) {

    show("Cannot divide", "by zero. #Retry");

    return;
  }

  switch (operation) {

    case '+':
      result = firstNumber + secondNumber;
      break;

    case '-':
      result = firstNumber - secondNumber;
      break;

    case '*':
      result = firstNumber * secondNumber;
      break;

    case '/':
      result = firstNumber / secondNumber;
      break;
  }

  lcd.clear();

  lcd.setCursor(0, 0);
  lcd.print("Result: #Retry");

  lcd.setCursor(0, 1);
  lcd.print(result, 2);
}

// Password Verification
void checkPassword() {

  if (strcmp(entry, PASSWORD) == 0) {

    show("Access Granted", "Door Open");

    digitalWrite(GREEN_LED, HIGH);
    digitalWrite(RED_LED, LOW);

    lockServo.write(SERVO_OPEN_ANGLE);

    delay(3000);

    lockServo.write(SERVO_CLOSED_ANGLE);

    digitalWrite(GREEN_LED, LOW);

    show("Door Closed", "Returning...");

    delay(1000);

  } else {

    show("Access Denied", "Wrong Password");

    digitalWrite(GREEN_LED, LOW);
    digitalWrite(RED_LED, HIGH);

    lockServo.write(SERVO_CLOSED_ANGLE);

    for (byte i = 0; i < 3; i++) {

      tone(BUZZER_PIN, 2000, 150);

      delay(300);
    }

    noTone(BUZZER_PIN);

    delay(1000);

    digitalWrite(RED_LED, LOW);
  }

  startLock();
}

// Setup
void setup() {

  pinMode(GREEN_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  digitalWrite(GREEN_LED, LOW);
  digitalWrite(RED_LED, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  lockServo.attach(SERVO_PIN);
  lockServo.write(SERVO_CLOSED_ANGLE);

  lcd.begin(16, 2);
  lcd.backlight();

  show("Arduino Project", "System Ready");

  delay(1500);

  menu();
}

// Main Loop
void loop() {

  char key = keypad.getKey();

  if (!key) {
    return;
  }

  // Return to Main Menu
  if (key == '*') {

    menu();

    return;
  }

  bool digit = key >= '0' && key <= '9';

  switch (state) {

    case MENU_STATE:

      if (key == '1') {

        startCalculator();

      } else if (key == '2') {

        startLock();
      }

      break;

    case FIRST_STATE:
    case SECOND_STATE:

      if (digit && addDigit(key, 6)) {

        showEntry(false);

      } else if (key == '#' && count > 0) {

        if (state == FIRST_STATE) {

          firstNumber = atof(entry);

          clearEntry();

          state = OPERATOR_STATE;

          show("1:+ 2:-", "3:x 4:/");

        } else {

          calculate();
        }
      }

      break;

    case OPERATOR_STATE:

      if (key >= '1' && key <= '4') {

        const char ops[] = {
          '+', '-', '*', '/'
        };

        operation = ops[key - '1'];

        clearEntry();

        state = SECOND_STATE;

        show("Second number:", "# to confirm");
      }

      break;

    case RESULT_STATE:

      if (key == '#') {

        startCalculator();
      }

      break;

    case LOCK_STATE:

      if (digit && addDigit(key, 6)) {

        showEntry(true);

      } else if (key == '#' && count > 0) {

        checkPassword();
      }

      break;
  }
}