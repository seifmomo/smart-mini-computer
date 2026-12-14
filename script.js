(() => {
  "use strict";

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  /* ---------- Scroll progress ---------- */

  const progressBar = $("#progressBar");
  let progressQueued = false;

  function updateProgress() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const progress = max > 0 ? (window.scrollY / max) * 100 : 0;
    if (progressBar) progressBar.style.width = `${Math.min(100, Math.max(0, progress))}%`;
    progressQueued = false;
  }

  window.addEventListener("scroll", () => {
    if (!progressQueued) {
      progressQueued = true;
      requestAnimationFrame(updateProgress);
    }
  }, { passive: true });

  window.addEventListener("resize", updateProgress);
  updateProgress();

  /* ---------- Reveal on scroll ---------- */

  const revealItems = $$(".reveal");
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-in"));
  }

  /* ---------- Active navigation ---------- */

  const navLinks = $$(".desktop-nav a");
  const navSections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window && navSections.length) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => {
          link.classList.toggle("is-active", link.getAttribute("href") === `#${entry.target.id}`);
        });
      });
    }, { rootMargin: "-38% 0px -56% 0px", threshold: 0 });
    navSections.forEach((section) => navObserver.observe(section));
  }

  /* ---------- Mobile navigation ---------- */

  const navToggle = $(".nav-toggle");
  const mobileNav = $("#mobileNav");

  if (navToggle && mobileNav) {
    const closeNav = () => {
      navToggle.setAttribute("aria-expanded", "false");
      mobileNav.style.maxHeight = "0px";
    };

    navToggle.addEventListener("click", () => {
      const isOpen = navToggle.getAttribute("aria-expanded") === "true";
      if (isOpen) {
        closeNav();
      } else {
        navToggle.setAttribute("aria-expanded", "true");
        mobileNav.style.maxHeight = `${mobileNav.scrollHeight}px`;
      }
    });

    $$("a", mobileNav).forEach((link) => link.addEventListener("click", closeNav));
    window.addEventListener("resize", () => {
      if (window.innerWidth > 980) closeNav();
    });
  }

  /* ---------- Code tabs ---------- */

  const codeTabs = $$(".code-tab");
  const codePanels = $$(".code-panel");

  function selectTab(name) {
    codeTabs.forEach((tab) => {
      const active = tab.dataset.tab === name;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    codePanels.forEach((panel) => {
      const active = panel.id === `panel-${name}`;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
    });
  }

  codeTabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectTab(tab.dataset.tab));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const next = codeTabs[(index + direction + codeTabs.length) % codeTabs.length];
      next.focus();
      selectTab(next.dataset.tab);
    });
  });

  /* ---------- Accordion ---------- */

  const accButtons = $$(".acc-trigger");

  function setAccordion(button, open) {
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    if (!panel) return;
    button.setAttribute("aria-expanded", String(open));
    panel.style.maxHeight = open ? `${panel.scrollHeight}px` : "0px";
  }

  accButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const isOpen = button.getAttribute("aria-expanded") === "true";
      accButtons.forEach((other) => {
        if (other !== button) setAccordion(other, false);
      });
      setAccordion(button, !isOpen);
    });
  });

  if (accButtons.length) {
    setAccordion(accButtons[0], true);
  }

  window.addEventListener("resize", () => {
    accButtons.forEach((button) => {
      if (button.getAttribute("aria-expanded") === "true") setAccordion(button, true);
    });
  });

  /* ---------- Pin map cross-highlighting ---------- */

  const pinRows = $$(".pin-table tr[data-pins]");
  const boardPins = $$(".board-pin");

  pinRows.forEach((row) => {
    const pins = row.dataset.pins.split(",").map((pin) => pin.trim());
    const groups = pins
      .map((pin) => document.querySelector(`.board-pin[data-pin="${pin}"]`))
      .filter(Boolean);

    row.addEventListener("mouseenter", () => {
      groups.forEach((group) => group.classList.add("active"));
    });
    row.addEventListener("mouseleave", () => {
      groups.forEach((group) => group.classList.remove("active"));
    });
  });

  boardPins.forEach((group) => {
    const pin = group.dataset.pin;
    const rows = pinRows.filter((row) =>
      row.dataset.pins.split(",").map((value) => value.trim()).includes(pin)
    );

    group.addEventListener("mouseenter", () => {
      rows.forEach((row) => row.classList.add("is-lit"));
    });
    group.addEventListener("mouseleave", () => {
      rows.forEach((row) => row.classList.remove("is-lit"));
    });
  });

  /* ---------- Device simulator ---------- */

  const sim = $("#simulator");
  if (!sim) return;

  const lcd1 = $("#lcdLine1");
  const lcd2 = $("#lcdLine2");
  const lcdMode = $("#lcdMode");
  const greenLed = $("#greenLed");
  const redLed = $("#redLed");
  const buzzerIcon = $("#buzzerIcon");
  const servoAngle = $("#servoAngle");
  const servoNeedle = $("#servoNeedle");
  const keypad = $(".keypad", sim);
  const keyButtons = $$(".key", sim);

  let simState = "MENU";
  let entry = "";
  let firstNumber = 0;
  let operation = "+";
  let busy = false;
  let timers = [];
  let audioContext = null;
  let activeOscillators = [];

  function clearTimers() {
    timers.forEach((timer) => clearTimeout(timer));
    timers = [];
  }

  function schedule(fn, delay) {
    const timer = setTimeout(fn, delay);
    timers.push(timer);
    return timer;
  }

  function setLCD(line1, line2, mode, cursor = false) {
    lcd1.textContent = line1;
    lcd2.textContent = line2;
    if (cursor) {
      const caret = document.createElement("span");
      caret.className = "lcd-cursor";
      caret.setAttribute("aria-hidden", "true");
      lcd2.appendChild(caret);
    }
    if (lcdMode) lcdMode.textContent = mode;
  }

  function setLED(element, on) {
    if (element) element.classList.toggle("is-on", on);
  }

  function setServo(angle) {
    if (servoAngle) servoAngle.textContent = `${angle}°`;
    if (servoNeedle) {
      const rotation = (angle - 75) * (110 / 90);
      servoNeedle.style.transform = `rotate(${rotation}deg)`;
    }
  }

  function setBuzzer(on) {
    if (buzzerIcon) buzzerIcon.classList.toggle("is-on", on);
  }

  function stopSound() {
    activeOscillators.forEach((oscillator) => {
      try { oscillator.stop(); } catch (error) { /* already stopped */ }
    });
    activeOscillators = [];
  }

  function playBeep(frequency, duration, delay = 0, volume = 0.035) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    if (!audioContext) audioContext = new AudioCtor();
    if (audioContext.state === "suspended") audioContext.resume();

    const start = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);

    activeOscillators.push(oscillator);
    oscillator.addEventListener("ended", () => {
      activeOscillators = activeOscillators.filter((item) => item !== oscillator);
    });
  }

  function playRejectBeeps() {
    playBeep(2000, 0.15, 0);
    playBeep(2000, 0.15, 0.3);
    playBeep(2000, 0.15, 0.6);
  }

  function menu() {
    clearTimers();
    stopSound();
    busy = false;
    simState = "MENU";
    entry = "";
    setLED(greenLed, false);
    setLED(redLed, false);
    setBuzzer(false);
    setServo(30);
    setLCD("1.Calculator", "2.Password Lock", "Menu");
  }

  function startCalculator() {
    simState = "FIRST";
    entry = "";
    setLCD("First number:", "# to confirm", "Calc");
  }

  function startLock() {
    simState = "LOCK";
    entry = "";
    setLCD("Enter password:", "# to confirm", "Lock");
  }

  function inputDigit(digit) {
    if (entry.length >= 6) return;
    entry += digit;

    if (simState === "LOCK") {
      setLCD("Enter password:", "*".repeat(entry.length), "Lock", true);
    } else if (simState === "FIRST") {
      setLCD("First number:", entry, "Calc", true);
    } else if (simState === "SECOND") {
      setLCD("Second number:", entry, "Calc", true);
    }
  }

  function calculate() {
    const secondNumber = parseFloat(entry) || 0;

    if (operation === "/" && secondNumber === 0) {
      simState = "RESULT";
      setLCD("Cannot divide", "by zero. #Retry", "Error");
      return;
    }

    let result = 0;
    switch (operation) {
      case "+": result = firstNumber + secondNumber; break;
      case "-": result = firstNumber - secondNumber; break;
      case "*": result = firstNumber * secondNumber; break;
      case "/": result = firstNumber / secondNumber; break;
      default: break;
    }

    simState = "RESULT";
    const formatted = Math.abs(result) >= 1e9 ? result.toExponential(2) : result.toFixed(2);
    setLCD("Result: #Retry", formatted, "Result");
  }

  function checkPassword() {
    busy = true;

    if (entry === "1234") {
      simState = "GRANTED";
      setLCD("Access Granted", "Door Open", "Unlocked");
      setLED(greenLed, true);
      setLED(redLed, false);
      setServo(120);

      schedule(() => {
        setServo(30);
        setLED(greenLed, false);
        setLCD("Door Closed", "Returning...", "Locked");
        schedule(() => {
          busy = false;
          startLock();
        }, 1000);
      }, 3000);
    } else {
      simState = "DENIED";
      setLCD("Access Denied", "Wrong Password", "Denied");
      setLED(greenLed, false);
      setLED(redLed, true);
      setBuzzer(true);
      playRejectBeeps();

      schedule(() => {
        setBuzzer(false);
        setLED(redLed, false);
        busy = false;
        startLock();
      }, 2100);
    }
  }

  function flashKey(key) {
    const button = keyButtons.find((item) => item.dataset.key === key);
    if (!button) return;
    button.classList.add("is-pressed");
    setTimeout(() => button.classList.remove("is-pressed"), 120);
  }

  function handleKey(key) {
    if (busy && key !== "*") return;
    if (key === "*") {
      menu();
      return;
    }

    const isDigit = /^[0-9]$/.test(key);

    switch (simState) {
      case "MENU":
        if (key === "1") startCalculator();
        else if (key === "2") startLock();
        break;

      case "FIRST":
        if (isDigit) inputDigit(key);
        else if (key === "#" && entry.length > 0) {
          firstNumber = parseFloat(entry) || 0;
          entry = "";
          simState = "OPERATOR";
          setLCD("1:+ 2:-", "3:x 4:/", "Operator");
        }
        break;

      case "OPERATOR":
        if (key >= "1" && key <= "4") {
          operation = { 1: "+", 2: "-", 3: "*", 4: "/" }[key];
          entry = "";
          simState = "SECOND";
          setLCD("Second number:", "# to confirm", "Calc");
        }
        break;

      case "SECOND":
        if (isDigit) inputDigit(key);
        else if (key === "#" && entry.length > 0) calculate();
        break;

      case "RESULT":
        if (key === "#") startCalculator();
        break;

      case "LOCK":
        if (isDigit) inputDigit(key);
        else if (key === "#" && entry.length > 0) checkPassword();
        break;

      default:
        break;
    }
  }

  function pressKey(key) {
    handleKey(key);
    flashKey(key);
  }

  keyButtons.forEach((button) => {
    button.addEventListener("click", () => {
      sim.focus({ preventScroll: true });
      pressKey(button.dataset.key);
    });
  });

  keypad.addEventListener("pointerdown", () => {
    sim.focus({ preventScroll: true });
  });

  sim.addEventListener("keydown", (event) => {
    let key = event.key;
    if (key === "Enter") key = "#";
    else if (key === "Escape") key = "*";

    if (key === "*" || key === "#" || /^[0-9]$/.test(key)) {
      event.preventDefault();
      pressKey(key);
    }
  });

  const resetButton = $("#resetSim");
  if (resetButton) resetButton.addEventListener("click", menu);

  $$("[data-demo]", sim).forEach((button) => {
    button.addEventListener("click", () => {
      const demo = button.dataset.demo;
      menu();
      sim.focus({ preventScroll: true });

      if (demo === "lock") {
        const sequence = ["2", "1", "2", "3", "4", "#"];
        sequence.forEach((key, index) => {
          schedule(() => pressKey(key), 450 + index * 300);
        });
      } else if (demo === "calc") {
        const sequence = ["1", "2", "5", "#", "1", "1", "5", "#"];
        sequence.forEach((key, index) => {
          schedule(() => pressKey(key), 450 + index * 280);
        });
      }
    });
  });

  setServo(30);
  setLCD("1.Calculator", "2.Password Lock", "Menu");
})();
